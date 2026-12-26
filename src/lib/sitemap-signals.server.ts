import type { SupabaseClient } from "@supabase/supabase-js";
import { feedSlug } from "@/lib/feed-slug";
import { ACTIVITY_PAGE_SIZE, SIGNALS_PAGE_SIZE } from "@/lib/sitemap-content";
import { SIGNALS_SOURCE } from "@/site/signals-db";
import { SITE_ACTIVITY_IN_SITEMAP } from "@/site/site.config";

/*
 * SHARED FILE: identical in every site's repo. Which tables to read comes from src/site/signals-db.ts.
 * Signal pages for the sitemaps, read with the public key (anon policies apply).
 * - Editorial signals: news, web and briefing stories. A story is listed only when its page
 *   opens with a full article, by the same rule /api/public/feed-story uses on that site;
 *   stories whose article never arrived would show "Signal not found" and stay out.
 * - GitHub activity: commits, pull requests and releases. Every one has a page; they get
 *   their own sitemap files so the editorial ones stay easy to find.
 * One address per slug, its newest copy, across all files; a GitHub item whose address a story
 * already uses is left out. Results stay in memory for an hour; the CDN also
 * caches each file for an hour.
 */
export type SignalRow = { title: string; published_at: string | null };
type Db = SupabaseClient;
const TTL_MS = 60 * 60 * 1000;
const BATCH = 1000;
const READY_BATCH = 200;
const READY_PARALLEL = 5;
const READ_PARALLEL = 8;

const cache = new Map<string, { at: number; value: unknown }>();
const pending = new Map<string, Promise<unknown>>();
function cached<T>(key: string, load: () => Promise<T>): Promise<T> {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL_MS) return Promise.resolve(hit.value as T);
  const running = pending.get(key);
  if (running) return running as Promise<T>;
  const p = load().then((value) => { cache.set(key, { at: Date.now(), value }); return value; }).finally(() => pending.delete(key));
  pending.set(key, p);
  return p;
}

/** Newest first, one row per slug (its newest copy), skipping slugs in `taken`. */
export function newestPerSlug<T extends SignalRow>(rows: readonly T[], taken: ReadonlySet<string> = new Set()): T[] {
  const bySlug = new Map<string, T>();
  for (const r of rows) {
    if (!r.title?.trim()) continue;
    const slug = feedSlug(r.title);
    if (!slug || taken.has(slug)) continue;
    const seen = bySlug.get(slug);
    if (!seen || String(r.published_at ?? "") > String(seen.published_at ?? "")) bySlug.set(slug, r);
  }
  return [...bySlug.values()].sort((a, b) => String(b.published_at ?? "").localeCompare(String(a.published_at ?? "")));
}

/**
 * Every row of a paged query. Moves on by the rows actually returned, so a server that caps a
 * page below BATCH is still read to the end; any failed page fails the whole read.
 */
export async function readAll<T>(query: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ;) {
    const { data, error } = await query(from, from + BATCH - 1);
    if (error) throw error;
    if (!data?.length) return out;
    out.push(...data);
    from += data.length;
  }
}

/** The URLs (of `urls`) whose story page opens with a full article. */
async function readyUrls(db: Db, urls: string[]): Promise<Set<string>> {
  const { ready } = SIGNALS_SOURCE;
  if ("table" in ready) {
    const rows = await readAll<{ url: string }>((a, b) => db.from(ready.table).select("url").order("url").range(a, b));
    return new Set(rows.map((r) => r.url));
  }
  const ok = new Set<string>();
  const step = READY_BATCH * READY_PARALLEL;
  for (let i = 0; i < urls.length; i += step) {
    const parts = Array.from({ length: READY_PARALLEL }, (_, j) => urls.slice(i + j * READY_BATCH, i + (j + 1) * READY_BATCH)).filter((part) => part.length);
    const results = await Promise.all(parts.map((part) => db.rpc(ready.rpc, { _urls: part })));
    for (const { data, error } of results) {
      if (error) throw error;
      for (const r of (data ?? []) as (string | Record<string, string | undefined>)[]) {
        const url = typeof r === "string" ? r : r[ready.rpc] ?? r["url"];
        if (url) ok.add(url);
      }
    }
  }
  return ok;
}

/** Every editorial signal whose page has a full article, newest first. */
export function editorialSignals(db: Db): Promise<SignalRow[]> {
  return cached("editorial", async () => {
    const items = await readAll<SignalRow & { url: string }>((a, b) =>
      db.from(SIGNALS_SOURCE.itemsTable).select("title,url,published_at").neq("source_type", "github").order("id").range(a, b));
    const ready = await readyUrls(db, [...new Set(items.map((i) => i.url).filter(Boolean))]);
    return newestPerSlug(items.filter((i) => ready.has(i.url))).map((r) => ({ title: r.title, published_at: r.published_at }));
  });
}

/** One file of editorial signals (1-based), or null past the end. */
export async function signalsPage(db: Db, page: number): Promise<SignalRow[] | null> {
  const all = await editorialSignals(db);
  const rows = all.slice((page - 1) * SIGNALS_PAGE_SIZE, page * SIGNALS_PAGE_SIZE);
  return rows.length || page === 1 ? rows : null;
}

/** Newest date of each editorial sitemap file. */
export async function signalsFileDates(db: Db): Promise<(string | null)[]> {
  const all = await editorialSignals(db);
  return Array.from({ length: Math.ceil(all.length / SIGNALS_PAGE_SIZE) }, (_, i) => all[i * SIGNALS_PAGE_SIZE]?.published_at ?? null);
}

const activity = (db: Db) => db.from(SIGNALS_SOURCE.itemsTable).select("title,published_at").eq("source_type", "github").neq("title", "");

/** How many GitHub activity items there are. */
export function activityCount(db: Db): Promise<number> {
  return cached("activity-count", async () => {
    const { count, error } = await db.from(SIGNALS_SOURCE.itemsTable).select("id", { count: "exact", head: true }).eq("source_type", "github").neq("title", "");
    if (error) throw error;
    return count ?? 0;
  });
}

/** Every GitHub activity address, newest first: one per slug, leaving out slugs a story already uses. */
export function activitySignals(db: Db): Promise<SignalRow[]> {
  return cached("activity", async () => {
    const [count, editorial] = await Promise.all([activityCount(db), editorialSignals(db)]);
    const starts = Array.from({ length: Math.ceil(count / BATCH) }, (_, i) => i * BATCH);
    const rows: SignalRow[] = [];
    // Read BATCH-sized slices of the table a few at a time; each slice is read to its end even
    // when the server caps a reply below BATCH, and any failed read fails the whole file.
    for (let i = 0; i < starts.length; i += READ_PARALLEL) {
      const parts = await Promise.all(starts.slice(i, i + READ_PARALLEL).map(async (start) => {
        const part: SignalRow[] = [];
        for (let from = start; from < start + BATCH;) {
          const { data, error } = await activity(db).order("id").range(from, start + BATCH - 1);
          if (error) throw error;
          if (!data?.length) break;
          part.push(...(data as SignalRow[]));
          from += data.length;
        }
        return part;
      }));
      for (const part of parts) rows.push(...part);
    }
    const taken = new Set(editorial.map((r) => feedSlug(r.title)));
    return newestPerSlug(rows, taken).map((r) => ({ title: r.title, published_at: r.published_at }));
  });
}

/** Newest date of each activity sitemap file (the first row of each file). */
/** No files, and no database read, when the site keeps GitHub activity out of its sitemap. */
export async function activityFileDates(db: Db, listed: boolean = SITE_ACTIVITY_IN_SITEMAP): Promise<(string | null)[]> {
  if (!listed) return [];
  const all = await activitySignals(db);
  return Array.from({ length: Math.ceil(all.length / ACTIVITY_PAGE_SIZE) }, (_, i) => all[i * ACTIVITY_PAGE_SIZE]?.published_at ?? null);
}

/**
 * One file of GitHub activity (1-based), or null past the end. A site that keeps GitHub activity
 * out of its sitemap gets an empty file for any page, without a database read.
 */
export async function activityPage(db: Db, page: number, listed: boolean = SITE_ACTIVITY_IN_SITEMAP): Promise<SignalRow[] | null> {
  if (!listed) return [];
  const all = await activitySignals(db);
  const rows = all.slice((page - 1) * ACTIVITY_PAGE_SIZE, page * ACTIVITY_PAGE_SIZE);
  return rows.length || page === 1 ? rows : null;
}

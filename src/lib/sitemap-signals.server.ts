import type { SupabaseClient } from "@supabase/supabase-js";
import { ACTIVITY_PAGE_SIZE, SIGNALS_PAGE_SIZE } from "@/lib/sitemap-content";

/*
 * SHARED FILE: identical in every site's repo.
 * Signal pages for the sitemaps, read with the public key (anon policies apply).
 * - Editorial signals: news, web and briefing stories. A story is listed only when its page
 *   opens with a full article, exactly as /api/public/feed-story serves it; stories whose
 *   article never arrived would show "Signal not found" and stay out.
 * - GitHub activity: commits, pull requests and releases. Every one has a page; they get
 *   their own sitemap files so the editorial ones stay easy to find.
 * Results stay in memory for an hour; the CDN also caches each file for an hour.
 */
type Row = { title: string; published_at: string | null };
type Db = SupabaseClient;
const TTL_MS = 60 * 60 * 1000;
const BATCH = 1000;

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

/** Newest first, one row per title (the newest copy). */
function newestPerTitle<T extends Row>(rows: T[]): T[] {
  const byTitle = new Map<string, T>();
  for (const r of rows) {
    const t = r.title?.trim();
    if (!t) continue;
    const seen = byTitle.get(t);
    if (!seen || String(r.published_at ?? "") > String(seen.published_at ?? "")) byTitle.set(t, r);
  }
  return [...byTitle.values()].sort((a, b) => String(b.published_at ?? "").localeCompare(String(a.published_at ?? "")));
}

async function readAll<T>(query: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += BATCH) {
    const { data, error } = await query(from, from + BATCH - 1);
    if (error) throw error;
    out.push(...(data ?? []));
    if (!data || data.length < BATCH) return out;
  }
}

/** Every editorial signal whose page has a full article, newest first. */
export function editorialSignals(db: Db): Promise<Row[]> {
  return cached("editorial", async () => {
    const [items, ready] = await Promise.all([
      readAll<Row & { url: string }>((a, b) => db.from("feed_items").select("title,url,published_at").neq("source_type", "github").order("id").range(a, b)),
      // The public policy on feed_articles only exposes articles with a body.
      readAll<{ url: string }>((a, b) => db.from("feed_articles").select("url").order("url").range(a, b)),
    ]);
    const live = new Set(ready.map((r) => r.url));
    return newestPerTitle(items.filter((i) => live.has(i.url)));
  });
}

/** One file of editorial signals (1-based), or null past the end. */
export async function signalsPage(db: Db, page: number): Promise<Row[] | null> {
  const all = await editorialSignals(db);
  const rows = all.slice((page - 1) * SIGNALS_PAGE_SIZE, page * SIGNALS_PAGE_SIZE);
  return rows.length || page === 1 ? rows : null;
}

/** Newest date of each editorial sitemap file. */
export async function signalsFileDates(db: Db): Promise<(string | null)[]> {
  const all = await editorialSignals(db);
  return Array.from({ length: Math.ceil(all.length / SIGNALS_PAGE_SIZE) }, (_, i) => all[i * SIGNALS_PAGE_SIZE]?.published_at ?? null);
}

const activity = () => (db: Db) => db.from("feed_items").select("title,published_at").eq("source_type", "github").neq("title", "");

/** How many GitHub activity items there are. */
export function activityCount(db: Db): Promise<number> {
  return cached("activity-count", async () => {
    const { count, error } = await db.from("feed_items").select("id", { count: "exact", head: true }).eq("source_type", "github").neq("title", "");
    if (error) throw error;
    return count ?? 0;
  });
}

/** Newest date of each activity sitemap file (the first row of each file). */
export function activityFileDates(db: Db): Promise<(string | null)[]> {
  return cached("activity-dates", async () => {
    const files = Math.ceil((await activityCount(db)) / ACTIVITY_PAGE_SIZE);
    return Promise.all(Array.from({ length: files }, async (_, i) => {
      const o = i * ACTIVITY_PAGE_SIZE;
      const { data } = await activity()(db).order("published_at", { ascending: false, nullsFirst: false }).order("id").range(o, o);
      return (data?.[0] as Row | undefined)?.published_at ?? null;
    }));
  });
}

/** One file of GitHub activity (1-based), or null past the end. */
export function activityPage(db: Db, page: number): Promise<Row[] | null> {
  return cached(`activity-${page}`, async () => {
    const start = (page - 1) * ACTIVITY_PAGE_SIZE;
    const rows: Row[] = [];
    for (let from = start; from < start + ACTIVITY_PAGE_SIZE; from += BATCH) {
      const { data, error } = await activity()(db).order("published_at", { ascending: false, nullsFirst: false }).order("id").range(from, Math.min(from + BATCH, start + ACTIVITY_PAGE_SIZE) - 1);
      if (error) throw error;
      rows.push(...((data ?? []) as Row[]));
      if (!data || data.length < BATCH) break;
    }
    if (!rows.length && page > 1) return null;
    return newestPerTitle(rows);
  });
}

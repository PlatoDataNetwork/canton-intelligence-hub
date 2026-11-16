import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { createClient } from "@supabase/supabase-js";
import { canonStory } from "@/lib/feed-total";

/* Compact, server-built list of every public Feed card (saved stories + official registry news, de-duplicated),
   so the /feed page renders its cards in the first HTML instead of downloading ~3 MB in the browser. */
export type FeedCard = { id: string; url: string; title: string; description: string | null; host: string | null; source_type: string; published_at: string | null; fetched_at: string | null; project_ids?: string[] };
export type FeedList = { items: FeedCard[]; projects: { id: string; name: string; website?: string }[]; ready?: string[] };

let cache: { at: number; data: FeedList } | null = null;
const clip = (s: string | null) => (s && s.length > 240 ? s.slice(0, 240) + "…" : s);

async function loadFeedList(): Promise<FeedList> {
  if (cache && Date.now() - cache.at < 60_000) return cache.data;
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"] || import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"];
  const url = process.env["SUPABASE_URL"] || import.meta.env["VITE_SUPABASE_URL"];
  const db = createClient(url, key, {
    auth: { persistSession: false },
    global: { fetch: (input, init) => { const h = new Headers(init?.headers); if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) h.delete("Authorization"); h.set("apikey", key); return fetch(input, { ...init, headers: h }); } },
  });
  const origin = new URL(getRequest().url).origin;
  const pages: Promise<FeedCard[]>[] = [];
  for (let from = 0; from < 5000; from += 1000) {
    pages.push(Promise.resolve(db.from("feed_items").select("id,url,title,description,host,source_type,project_ids,published_at,fetched_at").order("published_at", { ascending: false, nullsFirst: false }).order("id").range(from, from + 999)).then((r) => { if (r.error) throw r.error; return (r.data ?? []) as FeedCard[]; }));
  }
  const readyP = (async () => {
    const out: string[] = [];
    for (let from = 0; from < 20000; from += 1000) {
      const r = await db.rpc("ready_article_urls").range(from, from + 999);
      if (r.error) throw r.error;
      out.push(...((r.data ?? []) as string[]));
      if ((r.data ?? []).length < 1000) break;
    }
    return out;
  })().catch(() => null);
  const regP = fetch(`${origin}/canton/data/registry.json`).then((r) => (r.ok ? r.json() : {})).catch(() => ({}));
  const [rows, reg, ready] = await Promise.all([Promise.all(pages).then((p) => p.flat()), regP, readyP]);
  const R = reg as { projects?: { id: string; name: string; website?: string }[]; news?: { url: string; title: string; published?: string; fetched_at?: string; projects?: { id: string }[] }[] };
  const official = (R.news || []).map((n): FeedCard => {
    let host = ""; try { host = new URL(n.url).hostname.replace(/^www\./, ""); } catch { /* blank */ }
    return { id: n.url, url: n.url, title: n.title, description: null, host, source_type: "site", published_at: n.published || null, fetched_at: n.fetched_at || null, project_ids: (n.projects || []).map((p) => p.id) };
  });
  const seen = new Set<string>();
  const items = [...rows, ...official]
    .filter((i) => /^https:\/\//i.test(i.url) && i.title?.trim() && !seen.has(canonStory(i.url)) && !!seen.add(canonStory(i.url)))
    .map((i) => ({ ...i, description: clip(i.description) }));
  const projects = (R.projects || []).map((p) => ({ id: p.id, name: p.name, ...(p.website ? { website: p.website } : {}) }));
  const data: FeedList = { items, projects, ...(ready ? { ready } : {}) };
  if (items.length) cache = { at: Date.now(), data };
  return data;
}

export { loadFeedList };

/* Cards whose full article is saved; stories still waiting on a rewrite stay hidden from the lists
   (their story pages keep working for existing links). If the ready list can't be read, show everything. */
export async function readyCards(): Promise<FeedList> {
  const d = await loadFeedList();
  if (!d.ready) return { items: d.items, projects: d.projects };
  const ok = new Set(d.ready.map(canonStory));
  return { items: d.items.filter((i) => ok.has(canonStory(i.url))), projects: d.projects };
}

export const getFeedList = createServerFn({ method: "GET" }).handler(() => readyCards());

export type FeedStory = { item: FeedCard | null; article: { markdown: string; sourceUrl?: string; author?: string; truncated?: boolean } | null };

/* One story for /feed/$slug, resolved from the cached list (with the old shortened Muse slugs),
   plus its saved full article when this host can read it. */
export const getFeedStory = createServerFn({ method: "GET" })
  .inputValidator((d: { slug: string }) => ({ slug: String(d?.slug || "").slice(0, 200) }))
  .handler(async ({ data }): Promise<FeedStory> => {
    const { feedSlug } = await import("@/lib/feed-slug");
    const { items } = await loadFeedList();
    const slugs = items.map((i) => feedSlug(i.title || ""));
    let k = slugs.indexOf(data.slug);
    if (k < 0 && data.slug.length >= 30) k = slugs.findIndex((x) => x.startsWith(data.slug));
    if (k < 0) return { item: null, article: null };
    let item = items[k]!;
    if (item.description?.endsWith("…")) {
      const key = process.env["SUPABASE_PUBLISHABLE_KEY"] || import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"];
      const url = process.env["SUPABASE_URL"] || import.meta.env["VITE_SUPABASE_URL"];
      const db = createClient(url, key, { auth: { persistSession: false }, global: { fetch: (input, init) => { const h = new Headers(init?.headers); if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) h.delete("Authorization"); h.set("apikey", key); return fetch(input, { ...init, headers: h }); } } });
      const one = await db.from("feed_items").select("description").eq("id", item.id).maybeSingle();
      if (one.data) item = { ...item, description: (one.data as { description: string | null }).description };
    }
    let article: FeedStory["article"] = null;
    if (process.env["SUPABASE_SERVICE_ROLE_KEY"]) {
      try { const { getCachedArticle } = await import("@/research/rewrite.server"); const a = await getCachedArticle(item.url); article = a && typeof a["markdown"] === "string" ? (a as unknown as NonNullable<FeedStory["article"]>) : null; } catch { /* client fetches it */ }
    }
    return { item, article };
  });

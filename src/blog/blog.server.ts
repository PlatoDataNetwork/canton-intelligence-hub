/**
 * Every published signal for /blog, read with the public key: news, web and briefing stories whose
 * article is stored (the same rule the signals sitemap uses). The list stays in memory for five
 * minutes and is refreshed behind the reader's back after that.
 */
import { feedSlug } from "@/lib/feed-slug";
import { stripFeedPrefix } from "@/lib/feed-stamp";
import { newestPerSlug } from "@/lib/sitemap-signals.server";
import { publicDb } from "@/lib/server/public-db";
import { summaryText, type BlogPost } from "./blog-list";

const TTL_MS = 5 * 60_000,
  BATCH = 1000;
type Row = {
  title: string;
  url: string;
  description: string | null;
  host: string | null;
  source_type: string;
  published_at: string | null;
  fetched_at: string | null;
  topic: string | null;
  impact: string | null;
  source: string | null;
};
type Read = (
  from: number,
  to: number,
) => PromiseLike<{ data: unknown; error: unknown; count: number | null }>;

/** All rows of an ordered query: the first page carries the total, the rest are read together. */
async function readParallel<T>(read: Read): Promise<T[]> {
  const first = await read(0, BATCH - 1);
  if (first.error) throw first.error;
  const rows = (first.data ?? []) as T[];
  const starts: number[] = [];
  for (let from = BATCH; from < (first.count ?? 0); from += BATCH) starts.push(from);
  for (const r of await Promise.all(starts.map((from) => read(from, from + BATCH - 1)))) {
    if (r.error) throw r.error;
    rows.push(...((r.data ?? []) as T[]));
  }
  return rows;
}

async function load(): Promise<BlogPost[]> {
  const db = publicDb();
  const cols =
    "title,url,description,host,source_type,published_at,fetched_at,topic:meta->intel->>category,impact:meta->intel->>impact,source:meta->>source_name";
  const [items, ready] = await Promise.all([
    readParallel<Row>((a, b) =>
      db
        .from("feed_items")
        .select(cols, { count: "exact" })
        .neq("source_type", "github")
        .order("id")
        .range(a, b),
    ),
    readParallel<{ url: string }>((a, b) =>
      db.from("feed_articles").select("url", { count: "exact" }).order("url").range(a, b),
    ),
  ]);
  const urls = new Set(ready.map((r) => r.url));
  return newestPerSlug(items.filter((i) => urls.has(i.url)))
    .map((r) => ({
      slug: feedSlug(r.title),
      title: r.title.trim(),
      description: summaryText(stripFeedPrefix(r.description), r.title),
      source: r.source || r.host || "",
      sourceType: r.source_type,
      topic: r.topic,
      impact: r.impact,
      publishedAt: r.published_at,
      sortAt: r.published_at || r.fetched_at || "",
    }))
    .sort((a, b) => b.sortAt.localeCompare(a.sortAt));
}

let kept: { at: number; posts: BlogPost[] } | null = null;
let running: Promise<BlogPost[]> | null = null;
export async function allPosts(): Promise<BlogPost[]> {
  if (kept && Date.now() - kept.at < TTL_MS) return kept.posts;
  running ??= load()
    .then((posts) => {
      kept = { at: Date.now(), posts };
      return posts;
    })
    .finally(() => {
      running = null;
    });
  if (!kept) return running;
  running.catch(() => {
    /* Keep the last good list. */
  });
  return kept.posts;
}

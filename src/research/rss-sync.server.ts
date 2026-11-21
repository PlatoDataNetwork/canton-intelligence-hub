/* Official Canton news feeds (CantonNews.org + canton.network blog/news), pulled
   on a schedule into feed_items so every new article reaches Intelligence and the
   Signal Feed; the rewrite job then writes our attributed summary. */
export const RSS_FEEDS = [
  { url: "https://cantonnews.org/feed", host: "cantonnews.org" },
  { url: "https://www.canton.network/blog/rss.xml", host: "canton.network" },
  { url: "https://www.canton.network/news/rss.xml", host: "canton.network" },
];
export const RSS_RESYNC_MS = 60 * 60_000;

const decode = (s: string) => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
  .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;|&#39;/g, "'").replace(/&amp;/g, "&");
const strip = (s: string) => decode(s).replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
const tag = (x: string, t: string) => x.match(new RegExp(`<${t}[^>]*>([\\s\\S]*?)</${t}>`))?.[1] ?? "";

export function parseRss(xml: string, host: string) {
  return [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map(([, x]) => {
    const url = strip(tag(x!, "link"));
    const date = Date.parse(strip(tag(x!, "pubDate")));
    const image = x!.match(/<media:content[^>]*url="([^"]+)"/)?.[1];
    return { url, title: strip(tag(x!, "title")), description: strip(tag(x!, "description")).slice(0, 600), host, published_at: date ? new Date(date).toISOString() : null, image };
  }).filter((i) => i.url.startsWith("http") && i.title && !/\/today$/.test(i.url));
}

export async function syncRss(db: any, hashId: (s: string) => string, timeoutMs = 2000) {
  const lists = await Promise.all(RSS_FEEDS.map(async (f) => {
    try {
      const r = await fetch(f.url, { headers: { "User-Agent": "Mozilla/5.0 (compatible; CantonSignals/1.0)" }, signal: AbortSignal.timeout(timeoutMs) });
      return r.ok ? parseRss(await r.text(), f.host) : [];
    } catch { return []; }
  }));
  const rows = lists.flat().map((i) => ({ id: hashId(i.url.split("#")[0]!.split("?")[0]!.replace(/\/$/, "").toLowerCase()), url: i.url, title: i.title, description: i.description, host: i.host, source_type: "web", project_ids: [], published_at: i.published_at, meta: { feed: "rss", ...(i.image ? { image: i.image } : {}) } }));
  if (!rows.length) return 0;
  const { data: have } = await db.from("feed_items").select("id").in("id", rows.map((r) => r.id));
  const known = new Set((have ?? []).map((r: { id: string }) => r.id));
  const fresh = rows.filter((r) => !known.has(r.id));
  if (fresh.length) { const { error } = await db.from("feed_items").upsert(fresh, { onConflict: "id" }); if (error) throw error; }
  return fresh.length;
}

/* Which source pages are already out, so the article writer and the intel desk never publish the same page twice.
   Plain reads, before any page read or AI call; addresses are compared through sourceAddress(). */
import { sourceAddress } from "./source-address";

const PAGE = 1000, LOOKUP_CHUNK = 40;

/** Source pages cited by a published intel article or briefing: both are listed as `muse` rows that carry their sources. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function citedAddresses(db: any, since: string): Promise<Set<string>> {
  const out = new Set<string>();
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await db.from("feed_items").select("id,source:meta->>source_url,links:meta->source_links")
      .eq("source_type", "muse").gte("published_at", since).order("published_at", { ascending: false }).order("id").range(from, from + PAGE - 1);
    if (error) throw new Error(`Published sources read failed: ${error.message}`);
    for (const row of (data ?? []) as { source?: unknown; links?: unknown }[]) {
      if (typeof row.source === "string" && row.source) out.add(sourceAddress(row.source));
      for (const link of Array.isArray(row.links) ? row.links : []) {
        const url = (link as { url?: unknown } | null)?.url;
        if (typeof url === "string" && url) out.add(sourceAddress(url));
      }
    }
    if (!data || data.length < PAGE) break;
  }
  return out;
}

/** Of the given source pages, the ones the article writer has already published (a finished article under any
    spelling of the same address). Reads only the recent listings of the hosts concerned. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function rewrittenAddresses(db: any, urls: string[], since: string): Promise<Set<string>> {
  const wanted = new Set(urls.map(sourceAddress)), hosts = new Set<string>();
  for (const url of urls) {
    try { const host = new URL(url).hostname.toLowerCase().replace(/^www\./, ""); hosts.add(host); hosts.add(`www.${host}`); } catch { /* not an address */ }
  }
  const out = new Set<string>();
  if (!hosts.size) return out;
  const listed: string[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await db.from("feed_items").select("id,url").in("source_type", ["web", "news"]).in("host", [...hosts]).gte("published_at", since)
      .order("id").range(from, from + PAGE - 1);
    if (error) throw new Error(`Published sources read failed: ${error.message}`);
    for (const row of (data ?? []) as { url: string }[]) if (wanted.has(sourceAddress(row.url))) listed.push(row.url);
    if (!data || data.length < PAGE) break;
  }
  for (let i = 0; i < listed.length; i += LOOKUP_CHUNK) {
    const { data, error } = await db.from("feed_articles").select("url").eq("status", "ok").in("url", listed.slice(i, i + LOOKUP_CHUNK));
    if (error) throw new Error(`Published sources read failed: ${error.message}`);
    for (const row of (data ?? []) as { url: string }[]) out.add(sourceAddress(row.url));
  }
  return out;
}

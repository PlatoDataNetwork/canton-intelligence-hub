import { matchCrawler, visitPath } from "./crawler-match";

// Records one AI or search crawler page read in public.crawler_visits (a daily count per crawler and
// address) through the log_crawler_visit function. Only requests that reach the server are seen:
// files and pages answered from the edge cache never get here, so counts are a floor, not a total.
// The User-Agent is self-declared; nothing here verifies the crawler's network address.
export async function recordCrawlerVisit(request: Request, status: number): Promise<void> {
  const crawler = matchCrawler(request.headers.get("user-agent"));
  if (!crawler) return;
  const path = visitPath(request.method, request.url);
  if (!path) return;
  const url = (process.env["SUPABASE_URL"] || (import.meta.env["VITE_SUPABASE_URL"] as string | undefined))?.replace(/\/+$/, "");
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"] || (import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"] as string | undefined);
  if (!url || !key) return;
  try {
    await fetch(`${url}/rest/v1/rpc/log_crawler_visit`, {
      method: "POST",
      headers: { apikey: key, "Content-Type": "application/json" },
      body: JSON.stringify({ p_crawler: crawler, p_path: path, p_status: status }),
      signal: AbortSignal.timeout(1500),
    });
  } catch {
    /* recording must never slow or break a page */
  }
}

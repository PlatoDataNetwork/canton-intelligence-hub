// Orders Signal Feed rows for the Analyst's search_feed tool: best word match first, newest first between equals.

export type FeedRow = { url: string; title: string | null; description: string | null; host: string | null; source_type: string; published_at: string | null; fetched_at: string | null };

const COMMON = new Set("the and for with from about into what which who how why when are was were has have canton network news latest recent new update updates today week month announcements announcement signals".split(" "));
const at = (r: FeedRow) => Date.parse(r.published_at || r.fetched_at || "") || 0;

/** `newest` (a day range was given): a query of only common words lists the newest signals instead of nothing. */
export function rankSignals(rows: FeedRow[], query: string, newest = false): FeedRow[] {
  const all = query.toLowerCase().match(/[a-z0-9]{2,}/g) ?? [];
  const terms = [...new Set(all.filter((t) => !COMMON.has(t)))];
  const byDate = [...rows].sort((a, b) => at(b) - at(a));
  if (!terms.length) return newest || all.length ? byDate : [];
  return byDate
    .map((r) => {
      const title = (r.title ?? "").toLowerCase(), body = (r.description ?? "").toLowerCase();
      return { r, s: terms.reduce((n, t) => n + (title.includes(t) ? 3 : body.includes(t) ? 1 : 0), 0) };
    })
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s || at(b.r) - at(a.r))
    .map((x) => x.r);
}

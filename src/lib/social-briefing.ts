import { feedStamp, stripFeedPrefix } from "./feed-stamp";
import { feedSlug } from "./feed-slug";

/* Provider-independent social copy. Never publishes; the server publisher sends what these return. */
export const SITE = "https://canton.w3ai.io";
export const SIGNALS_PER_RUN = 4;
export const BRIEFING_HEADLINES = 6;
export type Channel = "telegram" | "linkedin" | "x" | "facebook";
export type FeedRow = { url: string; title: string; description: string; source_type: string; published_at: string | null };

export const articleUrl = (title: string) => `${SITE}/feed/${feedSlug(title)}`;

/** Articles only: GitHub activity is never posted. */
export const isArticle = (r: FeedRow) => r.source_type !== "github" && !/github\.com/i.test(r.url) && !!r.title.trim();

/** First complete sentence of the stored summary. */
export function summarySentence(desc: string): string {
  const s = stripFeedPrefix(desc).replace(/\s+/g, " ").trim();
  const m = s.match(/^.*?[.!?](?=\s|$)/);
  return (m ? m[0] : s).slice(0, 400);
}

/** Newest article signals not yet posted, at most SIGNALS_PER_RUN. */
export function pickSignals(rows: FeedRow[], posted: Set<string>, n = SIGNALS_PER_RUN): FeedRow[] {
  const seen = new Set<string>();
  return rows.filter(isArticle)
    .sort((a, b) => Date.parse(b.published_at ?? "") - Date.parse(a.published_at ?? ""))
    .filter((r) => { const k = feedSlug(r.title); if (posted.has(r.url) || seen.has(k)) return false; seen.add(k); return true; })
    .slice(0, n);
}

/** Six newest articles from the past hour. */
export function briefingRows(rows: FeedRow[], now: Date): FeedRow[] {
  const from = now.getTime() - 3600_000;
  return pickSignals(rows.filter((r) => { const t = Date.parse(r.published_at ?? ""); return t > from && t <= now.getTime(); }), new Set(), BRIEFING_HEADLINES);
}

export function formatSignalPost(r: FeedRow, at: Date, channel: Channel): string {
  const head = `Canton Signals >> ${feedStamp(at.toISOString())}`;
  const url = articleUrl(r.title);
  if (channel === "x") {
    const room = 280 - head.length - 23 - 4; // X counts every link as 23 characters
    const title = r.title.length > room ? r.title.slice(0, room - 1).trimEnd() + "…" : r.title;
    return `${head}\n\n${title}\n\n${url}`;
  }
  return [head, r.title.trim(), summarySentence(r.description), url].filter(Boolean).join("\n\n");
}

export function formatBriefingPost(rows: FeedRow[], at: Date, channel: Channel): string {
  const head = `Canton Briefings >> ${feedStamp(at.toISOString())}`;
  if (channel === "x") {
    let out = `${head}\n`;
    for (const [i, r] of rows.entries()) { const line = `\n${i + 1}. ${r.title}`; if (out.length + line.length > 280 - 30) break; out += line; }
    return `${out}\n\n${SITE}/feed`;
  }
  return `${head}\n\n${rows.map((r, i) => `${i + 1}. ${r.title.trim()}\n${articleUrl(r.title)}`).join("\n\n")}\n\nAll signals: ${SITE}/feed`;
}

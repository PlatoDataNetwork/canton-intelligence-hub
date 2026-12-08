import { feedStamp, stripFeedPrefix } from "./feed-stamp";
import { feedSlug } from "./feed-slug";
import { xLength } from "./social-x";
import { socialHashtags } from "./social-hashtags";

/* Provider-independent social copy. Never publishes; the server publisher sends what these return. */
export const SITE = "https://canton.w3ai.io";
export const SIGNALS_PER_RUN = 4;
export const BRIEFING_HEADLINES = 6;
/** X briefing threads carry two stories, each with headline, summary and link. */
export const X_BRIEFING_HEADLINES = 2;
export type Channel = "telegram" | "linkedin" | "x" | "x_canton" | "x_infiniti" | "facebook";
/** Both X accounts (@infinitimarkets and @CantonSignals) share X formatting and rules. */
export const isXChannel = (c: Channel) => c === "x" || c === "x_canton" || c === "x_infiniti";
/** Half-hour briefing slot (UTC ISO minute floored to :00 or :30), e.g. "2026-12-08T11:30". */
export const briefingSlotKey = (now: Date) => { const d = new Date(now); d.setUTCSeconds(0, 0); d.setUTCMinutes(d.getUTCMinutes() < 30 ? 0 : 30); return d.toISOString().slice(0, 16); };
/** X accounts get only the "Canton Briefings" thread; single "Canton Signals" posts stay on Telegram/LinkedIn. */
export const postsSignals = (c: Channel) => !isXChannel(c);
/** Every story URL an account already carried, in any format (signal or briefing), so nothing repeats. */
export const usedUrls = (posts: { item_urls?: string[] | null; dedupe_key?: string | null; kind?: string | null }[]) =>
  new Set<string>(posts.flatMap((p) => [...(p.item_urls ?? []), ...(p.kind === "signal" && p.dedupe_key ? [p.dedupe_key] : [])]));
export type FeedRow = { url: string; title: string; description: string; source_type: string; published_at: string | null };

export const articleUrl = (title: string) => `${SITE}/feed/${feedSlug(title)}`;

/** Articles only: GitHub activity is never posted. */
export const isArticle = (r: FeedRow) => r.source_type !== "github" && !/github\.com/i.test(r.url) && !!r.title.trim();

/** First complete sentence of the stored summary. */
export function summarySentence(desc: string): string {
  const s = stripFeedPrefix(desc).replace(/\s+/g, " ").trim();
  const m = s.match(/^.*?[.!?](?=\s|$)/);
  return m ? m[0] : s;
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
export function briefingRows(rows: FeedRow[], now: Date, used: Set<string> = new Set(), n = BRIEFING_HEADLINES): FeedRow[] {
  const from = now.getTime() - 3600_000;
  return pickSignals(rows.filter((r) => { const t = Date.parse(r.published_at ?? ""); return t > from && t <= now.getTime(); }), used, n);
}

export function formatSignalPost(r: FeedRow, at: Date, channel: Channel): string {
  const head = `Canton Signals >> ${feedStamp(at.toISOString())}`;
  const url = articleUrl(r.title);
  const tags = socialHashtags(`${r.title} ${r.description}`);
  if (isXChannel(channel)) {
    const room = 280 - xLength(head) - 23 - xLength(tags) - 6; // Reserve all hashtags and separators.
    // Never cut the headline: use fewer hashtags (keeping #InfinitiMarkets) until it fits.
    const list = tags.split(" ");
    let n = list.length;
    while (n > 1 && xLength(r.title.trim()) > room + xLength(tags) - xLength(list.slice(0, n).join(" "))) n--;
    return `${head}\n\n${r.title.trim()}\n\n${url}\n\n${list.slice(0, n).join(" ")}`;
  }
  return [head, r.title.trim(), summarySentence(r.description), url, tags].filter(Boolean).join("\n\n");
}

export function formatBriefingPost(rows: FeedRow[], at: Date, channel: Channel): string {
  const head = `Canton Briefings >> ${feedStamp(at.toISOString())}`;
  // X sends this complete briefing as a six-headline reply thread.
  const x = isXChannel(channel);
  return `${head}\n\n${rows.map((r, i) => `${i + 1}. ${r.title.trim()}\n${articleUrl(r.title)}${x ? `\n${stripFeedPrefix(r.description).replace(/\s+/g, " ").trim()}` : ""}`).join("\n\n")}\n\nAll signals: ${SITE}/feed\n\n${socialHashtags(rows.map((r) => `${r.title} ${r.description}`).join(" "))}`;
}

/** Trade posting on X is paused: trading/price/market stories never go to X; other channels are unaffected. */
const TRADE_RE = /\b(trad(e|es|ed|ing|er|ers)|price[sd]?|pricing|market ?cap|buy(s|ing)?|sell(s|ing|off)?|rall(y|ies|ied)|surge[sd]?|plunge[sd]?|bullish|bearish|long(s)?|short(s|ing)?|liquidat\w*|exchange listing|listed on|lists? (CC|Canton Coin)|perps?|futures|spot etf|OTC desk)\b/i;
export const isTradeRelated = (r: Pick<FeedRow, "title" | "description">) => TRADE_RE.test(`${r.title} ${r.description}`);
export const X_TRADE_POSTS_PAUSED = true;
export const rowsForChannel = (rows: FeedRow[], channel: Channel) =>
  isXChannel(channel) && X_TRADE_POSTS_PAUSED ? rows.filter((r) => !isTradeRelated(r)) : rows;

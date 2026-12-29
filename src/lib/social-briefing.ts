import { feedStamp, stripFeedPrefix } from "./feed-stamp";
import { feedSlug } from "./feed-slug";
import { xLength, xPostParts } from "./social-x";
import { socialHashtags } from "./social-hashtags";

/* Provider-independent social copy. Never publishes; the server publisher sends what these return. */
export const SITE = "https://canton.w3ai.io";
export const SIGNALS_PER_RUN = 4;
export const BRIEFING_HEADLINES = 6;
/** X briefing threads carry two stories, each with headline, summary and link. */
export const X_BRIEFING_HEADLINES = 2;
export const SOCIAL_DEDUPE_WINDOW_MS = 24 * 60 * 60 * 1000;
/** X briefings come from every published story of this many days that the account has never carried. */
export const QUEUE_LOOKBACK_MS = 7 * 24 * 60 * 60 * 1000;
/** With nothing new to post, an older Canton story is used, unless the account carried it this recently. */
export const ARCHIVE_REST_MS = 30 * 24 * 60 * 60 * 1000;
export const ARCHIVE_LABEL = "From the archive";
export type Channel = "telegram" | "linkedin" | "x" | "x_canton" | "x_infiniti" | "facebook";
/** All three X accounts share X formatting and rules. */
export const isXChannel = (c: Channel) => c === "x" || c === "x_canton" || c === "x_infiniti";
/** Hourly briefing slot (UTC ISO hour), e.g. "2026-12-13T11:00". */
export const briefingSlotKey = (now: Date) => { const d = new Date(now); d.setUTCMinutes(0, 0, 0); return d.toISOString().slice(0, 16); };
/** @CantonSignals posts at :00 and :30; every other X account keeps its hourly :00 slot. */
export const briefingSlotKeyFor = (channel: Channel, now: Date) => {
  if (channel !== "x_canton") return briefingSlotKey(now);
  const d = new Date(now);
  d.setUTCMinutes(d.getUTCMinutes() < 30 ? 0 : 30, 0, 0);
  return d.toISOString().slice(0, 16);
};
/** X accounts get only the "Canton Briefings" thread; single "Canton Signals" posts stay on Telegram/LinkedIn. */
export const postsSignals = (c: Channel) => !isXChannel(c);
export type FeedRow = { url: string; title: string; description: string; source_type: string; published_at: string | null };

const canonicalStoryUrl = (value: string) => {
  try {
    const url = new URL(value);
    for (const key of [...url.searchParams.keys()]) if (/^(utm_|fbclid$|gclid$)/i.test(key)) url.searchParams.delete(key);
    url.hash = "";
    url.pathname = url.pathname.replace(/\/+$/, "") || "/";
    return url.toString();
  } catch { return value.trim(); }
};
const storyTitle = (title: string) => title.toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/&/g, " and ").replace(/[^a-z0-9]+/g, " ").trim();
/** Story identity survives tracking-parameter and article-URL changes. */
export const storyKeys = (row: Pick<FeedRow, "url" | "title">) => [
  `url:${canonicalStoryUrl(row.url)}`,
  ...(storyTitle(row.title) ? [`title:${storyTitle(row.title)}`] : []),
];
const titlesFromPost = (body?: string | null) => {
  if (!body) return [];
  const blocks = body.split("\n\n");
  if (body.startsWith("Canton Briefings >>")) return blocks.filter((b) => /^\d+\. /.test(b)).map((b) => (b.split("\n")[0] ?? "").replace(/^\d+\.\s*/, ""));
  if (body.startsWith("Canton Signals >>")) return [(blocks[1]?.split("\n")[0] ?? "")];
  return [];
};
/** Per-account story identities from every prior format, including historical post bodies. */
export const usedStories = (posts: { item_urls?: string[] | null; dedupe_key?: string | null; kind?: string | null; body?: string | null }[]) => {
  const used = new Set<string>();
  for (const post of posts) {
    for (const url of [...(post.item_urls ?? []), ...(post.kind === "signal" && post.dedupe_key ? [post.dedupe_key] : [])]) used.add(`url:${canonicalStoryUrl(url)}`);
    for (const title of titlesFromPost(post.body)) if (storyTitle(title)) used.add(`title:${storyTitle(title)}`);
  }
  return used;
};

export const articleUrl = (title: string) => `${SITE}/signals/${feedSlug(title)}`;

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
    .filter((r) => {
      const keys = storyKeys(r);
      if (posted.has(r.url) || keys.some((key) => posted.has(key) || seen.has(key))) return false;
      for (const key of keys) seen.add(key);
      return true;
    })
    .slice(0, n);
}

/** Articles published in the last `ms` before `now`. */
export const publishedWithin = (rows: FeedRow[], now: Date, ms: number) => rows.filter((r) => { const t = Date.parse(r.published_at ?? ""); return t > now.getTime() - ms && t <= now.getTime(); });

/** Newest unposted articles from the past hour (six unless told otherwise): the Telegram and LinkedIn briefing. */
export function briefingRows(rows: FeedRow[], now: Date, used: Set<string> = new Set(), n = BRIEFING_HEADLINES): FeedRow[] {
  return pickSignals(publishedWithin(rows, now, 3600_000), used, n);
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

/** False when the headline is too long to post whole on X. */
export const fitsX = (r: FeedRow, at: Date, channel: Channel, archive = false) => xPostParts(formatBriefingPost([r], at, channel, archive)).length > 0;

export function formatBriefingPost(rows: FeedRow[], at: Date, channel: Channel, archive = false): string {
  const head = `Canton Briefings >> ${archive ? `${ARCHIVE_LABEL} · ` : ""}${feedStamp(at.toISOString())}`;
  // X sends this complete briefing as a six-headline reply thread.
  const x = isXChannel(channel);
  return `${head}\n\n${rows.map((r, i) => `${i + 1}. ${r.title.trim()}\n${articleUrl(r.title)}${x ? `\n${stripFeedPrefix(r.description).replace(/\s+/g, " ").trim()}` : ""}`).join("\n\n")}\n\nAll signals: ${SITE}/signals\n\n${socialHashtags(rows.map((r) => `${r.title} ${r.description}`).join(" "))}`;
}

/** Trade posting on X is paused: trading/price/market stories never go to X; other channels are unaffected. */
const TRADE_RE = /\b(trad(e|es|ed|ing|er|ers)|price[sd]?|pricing|market ?cap|buy(s|ing)?|sell(s|ing|off)?|rall(y|ies|ied)|surge[sd]?|plunge[sd]?|bullish|bearish|long(s)?|short(s|ing)?|liquidat\w*|exchange listing|listed on|lists? (CC|Canton Coin)|perps?|futures|spot etf|OTC desk)\b/i;
export const isTradeRelated = (r: Pick<FeedRow, "title" | "description">) => TRADE_RE.test(`${r.title} ${r.description}`);
export const X_TRADE_POSTS_PAUSED = true;
export const rowsForChannel = (rows: FeedRow[], channel: Channel) =>
  isXChannel(channel) && X_TRADE_POSTS_PAUSED ? rows.filter((r) => !isTradeRelated(r)) : rows;

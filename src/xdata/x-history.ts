/**
 * X Data history for @CantonSignals: the stored post record, how it is read from X and what each
 * read may cost. Pure and browser-safe; the server side is x-history.server.ts.
 *
 * SPENDING (X pay-per-use, Dec 2026 rates; read before changing a number here):
 *  - X bills about $0.005 for each post a read returns. Reading the same post twice in one UTC day
 *    is billed once; the ledger below still counts every post returned, so it errs on the high side.
 *  - A user lookup (our own profile) is about $0.010.
 *  - BACKFILL_CAP: the one-time history back-fill reads at most 3,200 posts in total (X itself
 *    stops at roughly the newest 3,200), about $16 once.
 *  - DAILY_POST_CAP: after the back-fill, at most 200 post reads per UTC day (new posts first,
 *    then metric updates of older ones), about $1.00/day, about $30/month.
 *  - PROFILE_DAILY_CAP: at most 48 profile lookups per UTC day (one per refresh), about $0.48/day.
 *  - Automatic refresh at most every 30 minutes (AUTO_EVERY_MS); a forced refresh (the page's
 *    Refresh button, `?refresh=1`) at most every 5 minutes (FORCED_EVERY_MS). One run at a time.
 *  Upper bound after the back-fill: about $1.48/day, about $45/month.
 */
import type { XDataBundle } from "./x-data";

export const USD_PER_POST = 0.005;
export const USD_PER_USER = 0.01;
export const BACKFILL_CAP = 3_200;
export const DAILY_POST_CAP = 200;
export const PROFILE_DAILY_CAP = 48;
export const PAGE_SIZE = 100;
export const AUTO_EVERY_MS = 30 * 60_000;
export const FORCED_EVERY_MS = 5 * 60_000;
/** X returns private metrics only for our own posts younger than 30 days; a day's margin keeps a page from straddling the edge. */
export const PRIVATE_AGE_MS = 29 * 86_400_000;
/** Posts the daily budget keeps back for brand-new posts before spending on metric updates of older ones. */
export const NEWEST_RESERVE = 40;
/** The public API returns this many newest posts with the account; the rest are paged. */
export const API_NEWEST = 200;
export const HANDLE = "CantonSignals";

export type XPostKind = "post" | "reply" | "repost" | "quote";
export type XMedia = { type: string; views: number | null; durationMs: number | null; quartiles: [number | null, number | null, number | null, number | null, number | null] | null };
export type XHistoryPost = {
  id: string; text: string; createdAt: string; kind: XPostKind;
  lang: string | null; conversationId: string | null;
  likes: number | null; reposts: number | null; replies: number | null; quotes: number | null; bookmarks: number | null; impressions: number | null;
  /** Private (owner-only) metrics: only for our posts under 30 days old. Null = X did not return it. */
  linkClicks: number | null; profileClicks: number | null; engagements: number | null;
  privateAt: string | null;
  media: XMedia[]; hashtags: string[]; mentions: string[]; links: string[];
  /** When these metrics were last read from X. */
  updatedAt: string;
};
export type XProfile = {
  id: string; handle: string; name: string | null; avatar: string | null; description: string | null;
  verified: boolean | null; verifiedType: string | null; createdAt: string | null;
  followers: number | null; following: number | null; postCount: number | null; listed: number | null; likes: number | null; media: number | null;
  fetchedAt: string;
};
export type XAudienceDay = { day: string; followers: number | null; following: number | null; posts: number | null; listed: number | null };
export type XDaily = { day: string; posts: number; replies: number; reposts: number; quotes: number; impressions: number; engagements: number };
export type XStatus = {
  storedPosts: number; accountPosts: number | null;
  backfillDone: boolean; backfillRead: number; backfillCap: number;
  readToday: number; dailyCap: number; day: string;
  lastRunAt: string | null; lastSuccessAt: string | null;
  /** Plain reason the reads are paused (credits, spend cap, rate limit), and until when. */
  stopped: { reason: string; until: string } | null;
  notes: string[];
};
export type XDataView = {
  generatedAt: string; handle: string;
  account: XProfile | null; status: XStatus;
  audience: XAudienceDay[]; daily: XDaily[];
  posts: XHistoryPost[];
  /** Cursor for the next (older) page, or null when every stored post is in `posts`. */
  nextBefore: string | null;
};
/** What a forced refresh did, in plain words (never internal errors). */
export type XRefreshOutcome = { ran: boolean; skipped: string | null; stopped: string | null; error: string | null };
export type XPostsPage = { posts: XHistoryPost[]; nextBefore: string | null; total: number };

// ---- X response parsing ----------------------------------------------------------------------
const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
const str = (v: unknown): string | null => (typeof v === "string" && v ? v : null);
const unescapeX = (s: string) => s.replaceAll("&gt;", ">").replaceAll("&lt;", "<").replaceAll("&amp;", "&");

/** One post from an X v2 timeline/lookup payload. `private` says whether owner metrics were requested. */
export function parsePost(t: any, media: Map<string, any>, at: string, withPrivate: boolean): XHistoryPost {
  const refs: Array<{ type?: string }> = Array.isArray(t?.referenced_tweets) ? t.referenced_tweets : [];
  const kind: XPostKind = refs.some((r) => r.type === "retweeted") ? "repost" : refs.some((r) => r.type === "replied_to") ? "reply" : refs.some((r) => r.type === "quoted") ? "quote" : "post";
  const pm = t?.public_metrics ?? {}, np = t?.non_public_metrics ?? {}, om = t?.organic_metrics ?? {};
  const e = t?.entities ?? {};
  const keys: string[] = Array.isArray(t?.attachments?.media_keys) ? t.attachments.media_keys : [];
  const priv = withPrivate && (t?.non_public_metrics || t?.organic_metrics);
  return {
    id: String(t.id), text: unescapeX(String(t?.note_tweet?.text ?? t?.text ?? "")), createdAt: String(t?.created_at ?? ""), kind,
    lang: str(t?.lang), conversationId: str(t?.conversation_id),
    likes: num(pm.like_count), reposts: num(pm.retweet_count), replies: num(pm.reply_count), quotes: num(pm.quote_count), bookmarks: num(pm.bookmark_count),
    impressions: num(np.impression_count) ?? num(pm.impression_count) ?? num(om.impression_count),
    linkClicks: priv ? num(np.url_link_clicks) ?? num(om.url_link_clicks) : null,
    profileClicks: priv ? num(np.user_profile_clicks) ?? num(om.user_profile_clicks) : null,
    engagements: priv ? num(np.engagements) ?? num(om.engagements) : null,
    privateAt: priv ? at : null,
    media: keys.map((k) => media.get(k)).filter(Boolean).map((m: any) => {
      const q = m.non_public_metrics ?? m.organic_metrics;
      const quart = q ? [num(q.playback_0_count), num(q.playback_25_count), num(q.playback_50_count), num(q.playback_75_count), num(q.playback_100_count)] as XMedia["quartiles"] : null;
      return { type: String(m.type ?? "unknown"), views: num(m.public_metrics?.view_count), durationMs: num(m.duration_ms), quartiles: quart && quart.some((x) => x !== null) ? quart : null };
    }),
    hashtags: Array.isArray(e.hashtags) ? [...new Set<string>(e.hashtags.map((h: any) => String(h.tag ?? "").toLowerCase()).filter(Boolean))] : [],
    mentions: Array.isArray(e.mentions) ? [...new Set<string>(e.mentions.map((m: any) => String(m.username ?? "").toLowerCase()).filter(Boolean))] : [],
    links: Array.isArray(e.urls) ? [...new Set<string>(e.urls.map((u: any) => String(u.unwound_url ?? u.expanded_url ?? "")).filter((u: string) => /^https?:\/\//.test(u) && !/^https?:\/\/(x|twitter)\.com\/[^/]+\/status\/\d+\/(photo|video)/.test(u)))] : [],
    updatedAt: at,
  };
}

export function parsePosts(payload: any, at: string, withPrivate: boolean): XHistoryPost[] {
  const media = new Map<string, any>((payload?.includes?.media ?? []).map((m: any) => [m.media_key, m]));
  return (Array.isArray(payload?.data) ? payload.data : []).filter((t: any) => t?.id).map((t: any) => parsePost(t, media, at, withPrivate));
}

export function parseProfile(payload: any, at: string): XProfile | null {
  const u = payload?.data;
  if (!u?.id) return null;
  const pm = u.public_metrics ?? {};
  return {
    id: String(u.id), handle: String(u.username ?? HANDLE), name: str(u.name), avatar: str(u.profile_image_url), description: str(u.description),
    verified: typeof u.verified === "boolean" ? u.verified : null, verifiedType: str(u.verified_type), createdAt: str(u.created_at),
    followers: num(pm.followers_count), following: num(pm.following_count), postCount: num(pm.tweet_count), listed: num(pm.listed_count),
    likes: num(pm.like_count), media: num(pm.media_count), fetchedAt: at,
  };
}

/** Merges a fresh read over the stored copy. Private metrics read earlier are kept when this read had none. */
export function mergePost(old: XHistoryPost | undefined, next: XHistoryPost): XHistoryPost {
  if (!old) return next;
  const keepPrivate = next.privateAt === null && old.privateAt !== null;
  const pick = <K extends keyof XHistoryPost>(k: K) => (next[k] === null ? old[k] : next[k]);
  return {
    ...next,
    likes: pick("likes"), reposts: pick("reposts"), replies: pick("replies"), quotes: pick("quotes"), bookmarks: pick("bookmarks"), impressions: pick("impressions"),
    linkClicks: keepPrivate ? old.linkClicks : next.linkClicks,
    profileClicks: keepPrivate ? old.profileClicks : next.profileClicks,
    engagements: keepPrivate ? old.engagements : next.engagements,
    privateAt: keepPrivate ? old.privateAt : next.privateAt,
    media: next.media.length ? next.media.map((m, i) => ({ ...m, quartiles: m.quartiles ?? old.media[i]?.quartiles ?? null, views: m.views ?? old.media[i]?.views ?? null })) : old.media,
  };
}

// ---- Credits / limits -----------------------------------------------------------------------
const STOP_TYPES = /credits?-depleted|spend-cap-reached|usage-capped|usage-cap/i;
/** A response that means "stop reading now": out of credits, spend cap, usage cap or rate limit. */
export function stopReason(status: number, body: string): string | null {
  if (status === 402) return "X API credits are used up";
  if (status === 429) return "X rate limit reached";
  const m = STOP_TYPES.exec(body);
  if (m) return /spend-cap/i.test(m[0]) ? "X API spend cap reached" : /usage/i.test(m[0]) ? "X API usage cap reached" : "X API credits are used up";
  return null;
}

// ---- Ledger ---------------------------------------------------------------------------------
export type Ledger = { day: string; reads: number; users: number; backfillReads: number };
export const utcDay = (ms: number) => new Date(ms).toISOString().slice(0, 10);
export const emptyLedger = (now: number): Ledger => ({ day: utcDay(now), reads: 0, users: 0, backfillReads: 0 });
/** The ledger for today: the daily counters start over each UTC day, the back-fill total never does. */
export const rollLedger = (l: Partial<Ledger> | null | undefined, now: number): Ledger => {
  const day = utcDay(now);
  const backfillReads = Math.max(0, Number(l?.backfillReads) || 0);
  return l?.day === day ? { day, reads: Math.max(0, Number(l.reads) || 0), users: Math.max(0, Number(l.users) || 0), backfillReads } : { day, reads: 0, users: 0, backfillReads };
};
export type Spend = "backfill" | "daily" | "user";
/** How many of `want` this ledger can still grant. */
export function available(l: Ledger, kind: Spend): number {
  if (kind === "backfill") return Math.max(0, BACKFILL_CAP - l.backfillReads);
  if (kind === "user") return Math.max(0, PROFILE_DAILY_CAP - l.users);
  return Math.max(0, DAILY_POST_CAP - l.reads);
}
export function applySpend(l: Ledger, kind: Spend, n: number): Ledger {
  if (kind === "backfill") return { ...l, backfillReads: Math.max(0, l.backfillReads + n) };
  if (kind === "user") return { ...l, users: Math.max(0, l.users + n) };
  return { ...l, reads: Math.max(0, l.reads + n) };
}

/**
 * How many older posts this run may refresh: what the day has left after the reserve for new posts,
 * spread over the refreshes still to come today so the budget does not run out by mid-morning.
 */
export function rotationBudget(l: Ledger, now: number): number {
  const left = available(l, "daily") - NEWEST_RESERVE;
  if (left <= 0) return 0;
  const endOfDay = Date.parse(l.day + "T00:00:00Z") + 86_400_000;
  const runsLeft = Math.max(1, Math.ceil((endOfDay - now) / AUTO_EVERY_MS));
  return Math.min(PAGE_SIZE, left, Math.max(5, Math.ceil(left / runsLeft)));
}

/** Older posts to refresh: under 30 days old and least recently updated first (private metrics), then older ones. */
export function rotationPick(posts: XHistoryPost[], now: number, budget: number): { young: string[]; old: string[] } {
  if (budget <= 0) return { young: [], old: [] };
  const byStale = (a: XHistoryPost, b: XHistoryPost) => Date.parse(a.updatedAt) - Date.parse(b.updatedAt) || a.id.localeCompare(b.id);
  const recent = (p: XHistoryPost) => now - Date.parse(p.createdAt) < PRIVATE_AGE_MS;
  const staleEnough = (p: XHistoryPost) => now - Date.parse(p.updatedAt) > 60 * 60_000;
  const young = posts.filter((p) => recent(p) && staleEnough(p)).sort(byStale).slice(0, budget).map((p) => p.id);
  const old = posts.filter((p) => !recent(p) && staleEnough(p)).sort(byStale).slice(0, budget - young.length).map((p) => p.id);
  return { young, old };
}

// ---- Ids and storage chunks -----------------------------------------------------------------
/** X ids are snowflakes: newer posts have larger ids. */
export const compareIds = (a: string, b: string) => (a.length - b.length) || (a < b ? -1 : a > b ? 1 : 0);
export const newestFirst = (a: XHistoryPost, b: XHistoryPost) => compareIds(b.id, a.id);
export const snowflakeMs = (id: string): number | null => { try { return Number(BigInt(id) >> 22n) + 1288834974657; } catch { return null; } };
export const CHUNK_PREFIX = "x_posts:cantonsignals:";
/** Posts are stored seven UTC days to a row, keyed by the first day, so rows stay a few hundred KB and sort by time. */
export function chunkKey(createdAt: string | number): string {
  const ms = typeof createdAt === "number" ? createdAt : Date.parse(createdAt);
  const day = Math.floor((Number.isFinite(ms) ? ms : 0) / 86_400_000);
  return CHUNK_PREFIX + new Date(Math.floor(day / 7) * 7 * 86_400_000).toISOString().slice(0, 10);
}

// ---- Totals for the page and the API --------------------------------------------------------
export const ownPost = (p: XHistoryPost) => p.kind !== "repost";
/** Likes + reposts + replies + quotes + saves. Null when X returned none of them. */
export function engagementOf(p: XHistoryPost): number | null {
  const parts = [p.likes, p.reposts, p.replies, p.quotes, p.bookmarks];
  return parts.every((v) => v === null) ? null : parts.reduce<number>((s, v) => s + (v ?? 0), 0);
}
export const videoViews = (p: XHistoryPost): number | null => {
  const v = p.media.filter((m) => m.type === "video" || m.type === "animated_gif").map((m) => m.views).filter((x): x is number => x !== null);
  return v.length ? v.reduce((s, x) => s + x, 0) : null;
};
export function dailySeries(posts: XHistoryPost[], tz = "America/New_York"): XDaily[] {
  const fmt = new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" });
  const map = new Map<string, XDaily>();
  for (const p of posts) {
    const t = Date.parse(p.createdAt); if (!Number.isFinite(t)) continue;
    const day = fmt.format(t);
    const d = map.get(day) ?? { day, posts: 0, replies: 0, reposts: 0, quotes: 0, impressions: 0, engagements: 0 };
    if (p.kind === "repost") d.reposts++; else { if (p.kind === "reply") d.replies++; else if (p.kind === "quote") d.quotes++; else d.posts++; d.impressions += p.impressions ?? 0; d.engagements += engagementOf(p) ?? 0; }
    map.set(day, d);
  }
  return [...map.values()].sort((a, b) => a.day.localeCompare(b.day));
}

/** Converts the stored record to the older one-account bundle that Social Pulse reads. Reposts are left out, as before. */
export function legacyBundle(view: XDataView | undefined | null): XDataBundle | undefined {
  if (!view) return undefined;
  if (!view.account) return { generatedAt: view.generatedAt, accounts: [] };
  const a = view.account;
  return {
    generatedAt: view.generatedAt,
    accounts: [{
      handle: a.handle, fetchedAt: a.fetchedAt,
      ...(a.name !== null ? { name: a.name } : {}), ...(a.avatar !== null ? { avatar: a.avatar } : {}), ...(a.description !== null ? { description: a.description } : {}),
      ...(a.followers !== null ? { followers: a.followers } : {}), ...(a.following !== null ? { following: a.following } : {}),
      ...(a.postCount !== null ? { postCount: a.postCount } : {}), ...(a.listed !== null ? { listed: a.listed } : {}),
      ...(view.status.stopped ? { staleReason: view.status.stopped.reason } : {}),
      posts: view.posts.filter(ownPost).map((p) => ({
        id: p.id, text: p.text, createdAt: p.createdAt, likes: p.likes ?? 0, reposts: p.reposts ?? 0, replies: p.replies ?? 0, quotes: p.quotes ?? 0,
        bookmarks: p.bookmarks ?? 0, impressions: p.impressions ?? 0, reply: p.kind === "reply", profileClicks: p.profileClicks, linkClicks: p.linkClicks,
      })),
    }],
  };
}

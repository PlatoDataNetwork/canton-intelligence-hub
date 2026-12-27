/* Presentation maths for the X Data page, over the stored @CantonSignals posts. Pure and tested.
   Every partial figure says how many posts it covers; a metric X did not return stays null. */
import { engagementOf, ownPost, videoViews, type XAudienceDay, type XHistoryPost, type XPostKind } from "./x-history";

export const TZ = "America/New_York";
export type HistoryFilters = { query: string; days: string; start: string; end: string; kind: string; sort: string };
export const INITIAL_FILTERS: HistoryFilters = { query: "", days: "30", start: "", end: "", kind: "all", sort: "recent" };

const ymd = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" });
export const estDay = (iso: string) => ymd.format(Date.parse(iso));
const estParts = (iso: string) => {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: TZ, hour: "numeric", hourCycle: "h23", weekday: "short" }).formatToParts(Date.parse(iso));
  return { hour: Number(parts.find((p) => p.type === "hour")?.value ?? 0) % 24, weekday: parts.find((p) => p.type === "weekday")?.value ?? "" };
};

export const hasVideo = (p: XHistoryPost) => p.media.some((m) => m.type === "video" || m.type === "animated_gif");
export const hasPhoto = (p: XHistoryPost) => p.media.some((m) => m.type === "photo");
export const KIND_LABEL: Record<XPostKind, string> = { post: "Post", reply: "Reply", repost: "Repost", quote: "Quote" };

/** Period, type and text filters, with periods counted back from the snapshot's US Eastern day, not the visitor's clock. */
export function filterHistory(posts: XHistoryPost[], f: HistoryFilters, snapshot: string): XHistoryPost[] {
  const q = f.query.trim().toLowerCase();
  let from = "", to = "9999-99-99";
  if (f.days === "custom") { from = f.start; to = f.end || to; if (!from || from > to) return []; }
  else if (f.days !== "all") {
    const n = Math.max(1, Number(f.days) || 30);
    const end = estDay(snapshot);
    from = estDay(new Date(Date.parse(end + "T12:00:00Z") - (n - 1) * 86_400_000).toISOString());
  }
  const list = posts.filter((p) => {
    const day = estDay(p.createdAt);
    if (day < from || day > to) return false;
    if (f.kind === "own" ? !ownPost(p) : f.kind !== "all" && f.kind !== p.kind) return false;
    if (q && !`${p.text} ${p.hashtags.map((h) => "#" + h).join(" ")} ${p.mentions.map((m) => "@" + m).join(" ")}`.toLowerCase().includes(q)) return false;
    return true;
  });
  return sortHistory(list, f.sort);
}

const SORTS: Record<string, (p: XHistoryPost) => number | null> = {
  engagement: engagementOf, impressions: (p) => p.impressions, likes: (p) => p.likes, reposts: (p) => p.reposts, replies: (p) => p.replies,
  quotes: (p) => p.quotes, saves: (p) => p.bookmarks, clicks: (p) => p.linkClicks, profile: (p) => p.profileClicks, video: videoViews,
  rate: (p) => { const e = engagementOf(p); return e !== null && p.impressions ? e / p.impressions : null; },
};
export function sortHistory(posts: XHistoryPost[], sort: string): XHistoryPost[] {
  const key = SORTS[sort];
  const byDate = (a: XHistoryPost, b: XHistoryPost) => Date.parse(b.createdAt) - Date.parse(a.createdAt);
  if (!key) return [...posts].sort(sort === "oldest" ? (a, b) => -byDate(a, b) : byDate);
  // Posts without the metric go last instead of counting as zero.
  return [...posts].sort((a, b) => { const x = key(a), y = key(b); return x === null && y === null ? byDate(a, b) : x === null ? 1 : y === null ? -1 : y - x || byDate(a, b); });
}

export type Covered = { value: number | null; covered: number };
const total = (posts: XHistoryPost[], get: (p: XHistoryPost) => number | null): Covered => {
  let value = 0, covered = 0;
  for (const p of posts) { const v = get(p); if (v !== null) { value += v; covered++; } }
  return { value: covered ? value : null, covered };
};
/** Headline figures over own posts (reposts are counted separately and never in engagement totals). */
export function headline(posts: XHistoryPost[]) {
  const own = posts.filter(ownPost);
  const impressions = total(own, (p) => p.impressions);
  const engagements = total(own, engagementOf);
  // The rate uses only posts that have both numbers, so it is never diluted by missing ones.
  const both = own.filter((p) => p.impressions !== null && engagementOf(p) !== null);
  const bi = both.reduce((s, p) => s + (p.impressions ?? 0), 0), be = both.reduce((s, p) => s + (engagementOf(p) ?? 0), 0);
  return {
    posts: own.length, reposts: posts.length - own.length, impressions, engagements,
    rate: { value: bi ? be / bi : null, covered: both.length },
    likes: total(own, (p) => p.likes), reposted: total(own, (p) => p.reposts), replies: total(own, (p) => p.replies),
    quotes: total(own, (p) => p.quotes), saves: total(own, (p) => p.bookmarks),
    linkClicks: total(own, (p) => p.linkClicks), profileClicks: total(own, (p) => p.profileClicks),
    videoViews: total(own.filter(hasVideo), videoViews), videoPosts: own.filter(hasVideo).length,
  };
}

export type Unit = "day" | "week" | "month";
const bucketOf = (day: string, unit: Unit) => {
  if (unit === "month") return day.slice(0, 7);
  if (unit === "day") return day;
  const d = new Date(day + "T12:00:00Z"); const back = (d.getUTCDay() + 6) % 7; // weeks start Monday
  return new Date(d.getTime() - back * 86_400_000).toISOString().slice(0, 10);
};
export function trend(posts: XHistoryPost[], unit: Unit) {
  const map = new Map<string, { key: string; posts: number; impressions: number; engagements: number }>();
  for (const p of posts.filter(ownPost)) {
    const key = bucketOf(estDay(p.createdAt), unit);
    const b = map.get(key) ?? { key, posts: 0, impressions: 0, engagements: 0 };
    b.posts++; b.impressions += p.impressions ?? 0; b.engagements += engagementOf(p) ?? 0; map.set(key, b);
  }
  return [...map.values()].sort((a, b) => a.key.localeCompare(b.key));
}
/** Follower growth from the saved daily audience figures; nothing is drawn until there are two days. */
export function followerTrend(audience: XAudienceDay[], unit: Unit) {
  const map = new Map<string, number>();
  for (const a of [...audience].sort((x, y) => x.day.localeCompare(y.day))) if (a.followers !== null) map.set(bucketOf(a.day, unit), a.followers);
  const out = [...map].map(([key, followers]) => ({ key, followers }));
  return out.length >= 2 ? out : [];
}

export function topPosts(posts: XHistoryPost[], n = 5) {
  return sortHistory(posts.filter(ownPost), "engagement").filter((p) => engagementOf(p) !== null).slice(0, n);
}

export type Group = { label: string; posts: number; avgEngagement: number | null; avgImpressions: number | null };
const group = (label: string, list: XHistoryPost[]): Group => {
  const e = total(list, engagementOf), i = total(list, (p) => p.impressions);
  return { label, posts: list.length, avgEngagement: e.value === null ? null : e.value / e.covered, avgImpressions: i.value === null ? null : i.value / i.covered };
};
/** What works: by post type and format, by hour and weekday in US Eastern time, and by hashtag, mention and link. */
export function whatWorks(posts: XHistoryPost[]) {
  const own = posts.filter(ownPost);
  const types = [
    group("Original posts", own.filter((p) => p.kind === "post")), group("Replies", own.filter((p) => p.kind === "reply")), group("Quotes", own.filter((p) => p.kind === "quote")),
    group("With video", own.filter(hasVideo)), group("With photo", own.filter(hasPhoto)), group("With a link", own.filter((p) => p.links.length > 0)), group("Text only", own.filter((p) => !p.media.length && !p.links.length)),
  ].filter((g) => g.posts > 0);
  const hours: Group[] = [], weekdays: Group[] = [];
  const parts = new Map(own.map((p) => [p.id, estParts(p.createdAt)]));
  for (let h = 0; h < 24; h++) hours.push(group(`${(h % 12) || 12} ${h < 12 ? "AM" : "PM"}`, own.filter((p) => parts.get(p.id)!.hour === h)));
  for (const w of ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]) weekdays.push(group(w, own.filter((p) => parts.get(p.id)!.weekday === w)));
  const terms = (pick: (p: XHistoryPost) => string[], n = 10) => {
    const m = new Map<string, XHistoryPost[]>();
    for (const p of own) for (const t of pick(p)) m.set(t, [...(m.get(t) ?? []), p]);
    return [...m].map(([t, list]) => group(t, list)).sort((a, b) => b.posts - a.posts || (b.avgEngagement ?? 0) - (a.avgEngagement ?? 0) || a.label.localeCompare(b.label)).slice(0, n);
  };
  const host = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return u; } };
  return {
    types, hours: hours.some((h) => h.posts) ? hours : [], weekdays: weekdays.some((w) => w.posts) ? weekdays : [],
    hashtags: terms((p) => p.hashtags.map((h) => "#" + h)), mentions: terms((p) => p.mentions.map((m) => "@" + m)), links: terms((p) => [...new Set(p.links.map(host))]),
  };
}

const CSV_KEYS = ["id", "createdAt", "kind", "text", "impressions", "engagements", "likes", "reposts", "replies", "quotes", "bookmarks", "linkClicks", "profileClicks", "videoViews", "hashtags", "mentions", "links", "lang", "conversationId", "url"] as const;
export function postsCsv(posts: XHistoryPost[], handle = "CantonSignals"): string {
  const q = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const row = (p: XHistoryPost) => [p.id, p.createdAt, KIND_LABEL[p.kind], p.text, p.impressions, engagementOf(p), p.likes, p.reposts, p.replies, p.quotes, p.bookmarks, p.linkClicks, p.profileClicks, videoViews(p), p.hashtags.join(" "), p.mentions.join(" "), p.links.join(" "), p.lang, p.conversationId, `https://x.com/${handle}/status/${p.id}`];
  return [CSV_KEYS.join(","), ...posts.map((p) => row(p).map(q).join(","))].join("\r\n");
}

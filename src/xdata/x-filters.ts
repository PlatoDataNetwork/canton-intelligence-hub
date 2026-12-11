import { engagement, type XAccountData, type XPost } from "./x-data";
export type AccountPost = XPost & { handle: string };
export type PostFilters = { account: string; query: string; days: string; start: string; end: string; kind: string; sort: string };
export function filterPosts(accounts: XAccountData[], f: PostFilters, snapshot: string): AccountPost[] {
  const to = f.days === "custom" ? Date.parse(`${f.end}T23:59:59.999Z`) : Date.parse(snapshot);
  const from = f.days === "custom" ? Date.parse(`${f.start}T00:00:00Z`) : f.days === "all" ? -Infinity : Date.parse(new Date(to).toISOString().slice(0, 10) + "T00:00:00Z") - (Number(f.days) - 1) * 86400000;
  if (!Number.isFinite(to) || Number.isNaN(from) || from > to) return [];
  const query = f.query.trim().toLowerCase();
  return accounts.flatMap((a) => (a.posts ?? []).map((p) => ({ ...p, handle: a.handle })))
    .filter((p) => (f.account === "all" || p.handle === f.account) && (!query || `${p.text} ${p.handle}`.toLowerCase().includes(query)) && Date.parse(p.createdAt) >= from && Date.parse(p.createdAt) <= to && (f.kind === "all" || (f.kind === "replies" ? !!p.reply : !p.reply)))
    .sort((a, b) => f.sort in METRIC ? METRIC[f.sort]!(b) - METRIC[f.sort]!(a) : f.sort === "engagement" ? engagement(b) - engagement(a) : f.sort === "impressions" ? b.impressions - a.impressions : f.sort === "likes" ? b.likes - a.likes : Date.parse(b.createdAt) - Date.parse(a.createdAt));
}
const METRIC: Record<string, (p: XPost) => number> = { reposts: (p) => p.reposts, replies: (p) => p.replies, saves: (p) => p.bookmarks, clicks: (p) => p.linkClicks ?? 0, rate: (p) => (p.impressions ? engagement(p) / p.impressions : 0) };

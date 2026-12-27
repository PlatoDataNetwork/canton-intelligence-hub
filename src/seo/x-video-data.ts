export const X_VIDEO_ID = "2136524866698293428";
export const X_VIDEO_IDS = ["2136915600178061381", X_VIDEO_ID] as const;
export type XVideoId = (typeof X_VIDEO_IDS)[number];
export const isXVideoId = (id: string): id is XVideoId => X_VIDEO_IDS.some((allowed) => allowed === id);
export const X_VIDEO_URL = `https://x.com/cantonsignals/status/${X_VIDEO_ID}`;
export const X_VIDEO_CACHE_MS = 5 * 60_000;
export const X_VIDEO_METRICS = [
  { key: "impressions", label: "Post impressions" },
  { key: "videoViews", label: "Video views" },
  { key: "likes", label: "Likes" },
  { key: "reposts", label: "Reposts" },
  { key: "replies", label: "Replies" },
  { key: "quotes", label: "Quotes" },
  { key: "bookmarks", label: "Bookmarks" },
] as const;
export type XVideoMetric = (typeof X_VIDEO_METRICS)[number]["key"];
export type XVideoSnapshot = {
  fetchedAt: string | null;
  attemptedAt: string;
  text?: string;
  metrics: Partial<Record<XVideoMetric, number>>;
  error?: string;
};
export function publicXVideo(payload: unknown, id: XVideoId = X_VIDEO_ID): Pick<XVideoSnapshot, "metrics" | "text"> {
  const p = payload as { data?: { id?: string; text?: string; author_id?: string; public_metrics?: Record<string, unknown> }; includes?: { users?: { id: string; username?: string; protected?: boolean }[]; media?: { type?: string; public_metrics?: { view_count?: unknown } }[] } };
  const author = p.includes?.users?.find((u) => u.id === p.data?.author_id);
  if (p.data?.id !== id || author?.username?.toLowerCase() !== "cantonsignals" || author.protected !== false) throw new Error("The requested public CantonSignals post was not returned.");
  const metrics: XVideoSnapshot["metrics"] = {};
  const fields = { impressions: "impression_count", likes: "like_count", reposts: "retweet_count", replies: "reply_count", quotes: "quote_count", bookmarks: "bookmark_count" } as const;
  for (const [key, field] of Object.entries(fields)) {
    const n = p.data.public_metrics?.[field];
    if (typeof n === "number" && Number.isFinite(n) && n >= 0) metrics[key as XVideoMetric] = n;
  }
  const views = p.includes?.media?.filter((m) => m.type === "video").map((m) => m.public_metrics?.view_count);
  if (views?.length && views.every((v): v is number => typeof v === "number" && Number.isFinite(v) && v >= 0)) metrics.videoViews = views.reduce((a, b) => a + b, 0);
  return { metrics, ...(typeof p.data.text === "string" ? { text: p.data.text } : {}) };
}
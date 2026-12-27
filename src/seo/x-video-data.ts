export const X_VIDEO_ID = "2136524866698293428";
export const X_VIDEO_IDS = ["2136915600178061381", "2136790390917193815", X_VIDEO_ID] as const;
export type XVideoId = (typeof X_VIDEO_IDS)[number];
export const isXVideoId = (id: string): id is XVideoId => X_VIDEO_IDS.some((allowed) => allowed === id);
export const X_VIDEO_URL = `https://x.com/cantonsignals/status/${X_VIDEO_ID}`;
export const X_VIDEO_CACHE_MS = 5 * 60_000;
/** Stored snapshots without this marker predate the post card fields and are refreshed once. */
export const X_VIDEO_SHAPE = 2;
export const X_VIDEO_METRICS = [
  { key: "impressions", label: "Post Views" },
  { key: "likes", label: "Likes" },
  { key: "reposts", label: "Reposts" },
  { key: "replies", label: "Replies" },
  { key: "quotes", label: "Quotes" },
  { key: "bookmarks", label: "Bookmarks" },
] as const;
export type XVideoMetric = (typeof X_VIDEO_METRICS)[number]["key"] | "videoViews";
export type XVideoMedia = { previewUrl: string; durationMs?: number; width?: number; height?: number };
export type XVideoAuthor = { name: string; username: string; avatar?: string; verified: boolean };
export type XVideoSnapshot = {
  shape?: number;
  fetchedAt: string | null;
  attemptedAt: string;
  text?: string;
  createdAt?: string;
  author?: XVideoAuthor;
  media?: XVideoMedia;
  metrics: Partial<Record<XVideoMetric, number>>;
  error?: string;
};

function httpsOn(value: unknown, host: string): string | undefined {
  if (typeof value !== "string") return undefined;
  try {
    const u = new URL(value);
    return u.protocol === "https:" && u.hostname === host && !u.username && !u.password && !u.port ? u.href : undefined;
  } catch { return undefined; }
}
/** Only X's own image host may supply avatars and previews. */
export const xImageUrl = (value: unknown) => httpsOn(value, "pbs.twimg.com");
const positive = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n) && n > 0;

type RawMedia = { type?: string; public_metrics?: { view_count?: unknown }; preview_image_url?: unknown; duration_ms?: unknown; width?: unknown; height?: unknown };
function videoMedia(list: RawMedia[] | undefined): XVideoMedia | undefined {
  for (const m of list ?? []) {
    if (m.type !== "video") continue;
    const previewUrl = xImageUrl(m.preview_image_url);
    if (!previewUrl) continue;
    return { previewUrl, ...(positive(m.duration_ms) ? { durationMs: m.duration_ms } : {}), ...(positive(m.width) && positive(m.height) ? { width: m.width, height: m.height } : {}) };
  }
  return undefined;
}

export function publicXVideo(payload: unknown, id: XVideoId = X_VIDEO_ID): Pick<XVideoSnapshot, "metrics" | "text" | "createdAt" | "author" | "media"> {
  const p = payload as { data?: { id?: string; text?: string; author_id?: string; created_at?: unknown; public_metrics?: Record<string, unknown> }; includes?: { users?: { id: string; username?: string; name?: unknown; profile_image_url?: unknown; verified?: unknown; protected?: boolean }[]; media?: RawMedia[] } };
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
  const created = typeof p.data.created_at === "string" && Number.isFinite(Date.parse(p.data.created_at)) ? p.data.created_at : undefined;
  const avatar = xImageUrl(author.profile_image_url);
  const media = videoMedia(p.includes?.media);
  return {
    metrics,
    ...(typeof p.data.text === "string" ? { text: p.data.text } : {}),
    ...(created ? { createdAt: created } : {}),
    author: { name: typeof author.name === "string" && author.name.trim() ? author.name.trim() : author.username, username: author.username, verified: author.verified === true, ...(avatar ? { avatar } : {}) },
    ...(media ? { media } : {}),
  };
}

/** X image at one of its named sizes (small ≈ 680px, medium ≈ 1200px wide). */
export function xImageSized(url: string, name: "small" | "medium"): string {
  const u = new URL(url);
  u.searchParams.set("name", name);
  return u.href;
}

export function xDuration(ms: number): string {
  const s = Math.round(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export type XPostPart = { text: string; href?: string };
/** Post text as plain and link parts; the trailing t.co link X appends for attached media is dropped. */
export function xPostParts(text: string, hasMedia: boolean): XPostPart[] {
  let body = text.replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&amp;", "&");
  if (hasMedia) body = body.replace(/\s*https:\/\/t\.co\/\w+\s*$/, "");
  const parts: XPostPart[] = [];
  for (const piece of body.split(/(https?:\/\/[^\s<>"]+)/)) {
    if (!piece) continue;
    if (!/^https?:\/\//.test(piece)) { parts.push({ text: piece }); continue; }
    const tail = /[.,;:!?)\]]+$/.exec(piece)?.[0] ?? "";
    const link = tail ? piece.slice(0, -tail.length) : piece;
    let ok = false;
    try { ok = /^https?:$/.test(new URL(link).protocol); } catch { ok = false; }
    parts.push(ok ? { text: link.replace(/^https?:\/\//, ""), href: link } : { text: link });
    if (tail) parts.push({ text: tail });
  }
  return parts;
}

/** Strip obsolete playable files from older durable snapshots without losing their card data. */
export function withoutXVideoVariants(snapshot: XVideoSnapshot): XVideoSnapshot {
  if (!snapshot.media) return snapshot;
  const { previewUrl, durationMs, width, height } = snapshot.media;
  return { ...snapshot, media: { previewUrl, ...(durationMs !== undefined ? { durationMs } : {}), ...(width !== undefined ? { width } : {}), ...(height !== undefined ? { height } : {}) } };
}

export type XWidgets = { widgets: { createTweet: (id: string, target: HTMLElement, options: { conversation: "none"; dnt: true; align: "center"; theme: "light" | "dark" }) => Promise<HTMLElement | undefined> } };
let widgetsLoading: Promise<XWidgets> | undefined;
/** Called only after Play. Share one official script, including one already installed by another reader. */
export function loadXWidgets(): Promise<XWidgets> {
  const current = () => (window as Window & { twttr?: XWidgets }).twttr;
  if (current()?.widgets?.createTweet) return Promise.resolve(current()!);
  if (widgetsLoading) return widgetsLoading;
  widgetsLoading = new Promise<XWidgets>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>('script[src="https://platform.x.com/widgets.js"],script[src="https://platform.twitter.com/widgets.js"]');
    const script = existing ?? document.createElement("script");
    const finish = (error?: Error) => {
      clearTimeout(timer);
      script.removeEventListener("load", loaded);
      script.removeEventListener("error", failed);
      if (error) { script.remove(); reject(error); } else resolve(current()!);
    };
    const loaded = () => finish(current()?.widgets?.createTweet ? undefined : new Error("X player unavailable"));
    const failed = () => finish(new Error("X player script failed"));
    const timer = setTimeout(() => finish(new Error("X player timed out")), 30_000);
    script.addEventListener("load", loaded);
    script.addEventListener("error", failed);
    if (!existing) { script.src = "https://platform.x.com/widgets.js"; script.async = true; document.head.append(script); }
  }).catch((error: unknown) => { widgetsLoading = undefined; throw error; });
  return widgetsLoading;
}

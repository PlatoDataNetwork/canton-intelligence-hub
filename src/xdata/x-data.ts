export type XPost = {
  id: string; text: string; createdAt: string;
  likes: number; reposts: number; replies: number; quotes: number; bookmarks: number; impressions: number;
  reply?: boolean;
  profileClicks: number | null;
  linkClicks: number | null;
};
export type XAccountData = {
  handle: string; fetchedAt: string; error?: string; staleReason?: string;
  name?: string; avatar?: string; description?: string;
  followers?: number; following?: number; postCount?: number; listed?: number; posts?: XPost[];
};
export type XDataBundle = { generatedAt: string; accounts: XAccountData[] };

/** X's account-wide post totals, never the loaded or filtered timeline size. */
export function totalAccountPosts(accounts: XAccountData[], handle = "all"): number | null {
  const selected = accounts.filter((a) => handle === "all" || a.handle === handle);
  if (!selected.length || selected.some((a) => a.error || typeof a.postCount !== "number" || !Number.isSafeInteger(a.postCount) || a.postCount < 0)) return null;
  return selected.reduce((total, a) => total + (a.postCount ?? 0), 0);
}

export const engagement = (p: XPost) => p.likes + p.reposts + p.replies + p.quotes + p.bookmarks;

function optionalTotal(posts: XPost[], key: "profileClicks" | "linkClicks") {
  let available = false;
  const total = posts.reduce((sum, post) => {
    const value = post[key];
    if (typeof value !== "number") return sum;
    available = true;
    return sum + value;
  }, 0);
  return available ? total : null;
}

export function summarize(posts: XPost[]) {
  const impressions = posts.reduce((s, p) => s + p.impressions, 0);
  const eng = posts.reduce((s, p) => s + engagement(p), 0);
  return {
    posts: posts.length,
    impressions,
    engagements: eng,
    rate: impressions ? eng / impressions : 0,
    likes: posts.reduce((s, p) => s + p.likes, 0),
    reposts: posts.reduce((s, p) => s + p.reposts, 0),
    replies: posts.reduce((s, p) => s + p.replies, 0),
    quotes: posts.reduce((s, p) => s + p.quotes, 0),
    bookmarks: posts.reduce((s, p) => s + p.bookmarks, 0),
    profileClicks: optionalTotal(posts, "profileClicks"),
    linkClicks: optionalTotal(posts, "linkClicks"),
  };
}

/** Non-reply posts and replies per UTC day for the last `days` days, oldest first. */
export function dailyCounts(posts: XPost[], days = 14, now = Date.now()) {
  const out: Array<{ day: string; posts: number; replies: number; engagements: number }> = [];
  for (let i = days - 1; i >= 0; i--) {
    const day = new Date(now - i * 86_400_000).toISOString().slice(0, 10);
    const list = posts.filter((p) => p.createdAt.slice(0, 10) === day);
    out.push({
      day,
      posts: list.filter((p) => !p.reply).length,
      replies: list.filter((p) => p.reply).length,
      engagements: list.reduce((s, p) => s + engagement(p), 0),
    });
  }
  return out;
}

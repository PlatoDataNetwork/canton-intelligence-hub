export type XPost = { id: string; text: string; createdAt: string; likes: number; reposts: number; replies: number; quotes: number; bookmarks: number; impressions: number };
export type XAccountData = {
  handle: string; fetchedAt: string; error?: string; staleReason?: string;
  name?: string; avatar?: string; description?: string;
  followers?: number; following?: number; postCount?: number; listed?: number; posts?: XPost[];
};
export type XDataBundle = { generatedAt: string; accounts: XAccountData[] };

export const engagement = (p: XPost) => p.likes + p.reposts + p.replies + p.quotes + p.bookmarks;

export function summarize(posts: XPost[]) {
  const impressions = posts.reduce((s, p) => s + p.impressions, 0);
  const eng = posts.reduce((s, p) => s + engagement(p), 0);
  return { posts: posts.length, impressions, engagements: eng, rate: impressions ? eng / impressions : 0 };
}

/** Posts per UTC day for the last `days` days, oldest first. */
export function dailyCounts(posts: XPost[], days = 14, now = Date.now()) {
  const out: Array<{ day: string; posts: number; engagements: number }> = [];
  for (let i = days - 1; i >= 0; i--) {
    const day = new Date(now - i * 86_400_000).toISOString().slice(0, 10);
    const list = posts.filter((p) => p.createdAt.slice(0, 10) === day);
    out.push({ day, posts: list.length, engagements: list.reduce((s, p) => s + engagement(p), 0) });
  }
  return out;
}

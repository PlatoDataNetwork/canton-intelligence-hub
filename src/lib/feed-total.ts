/** Same story identity as the Signal Feed (public/canton/feed.js canon): no hash/query, no trailing slash, lower-case. */
export const canonStory = (url: string) => { try { const u = new URL(url); u.hash = ""; u.search = ""; return u.href.replace(/\/$/, "").toLowerCase(); } catch { return String(url || "").toLowerCase(); } };

/** Total distinct Signal Feed stories: saved stories plus official registry news, de-duplicated like the feed. */
export function countStories(stories: { url: string; title?: string | null }[]): number {
  const keys = new Set<string>();
  for (const s of stories) if (typeof s.url === "string" && /^https:\/\//i.test(s.url) && String(s.title ?? "").trim()) keys.add(canonStory(s.url));
  return keys.size;
}

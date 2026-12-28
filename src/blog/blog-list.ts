/** Pure list rules for /blog: filtering, paging, featured picks. No database access. */
export type BlogPost = {
  slug: string;
  title: string;
  description: string;
  source: string;
  sourceType: string;
  topic: string | null;
  impact: string | null;
  publishedAt: string | null;
  sortAt: string;
};
export type BlogCard = Omit<BlogPost, "sortAt" | "impact">;
export type BlogPage = {
  posts: BlogCard[];
  lead: BlogCard | null;
  featured: BlogCard[];
  topics: { name: string; count: number }[];
  total: number;
  matches: number;
  page: number;
  pages: number;
};
export const BLOG_PER_PAGE = 24;

/** Stored summary as plain text: no markdown marks, no repeated headline, and only the first item of a bulleted roundup. */
export function summaryText(text: string, title: string) {
  let out = text
    .replace(/\*\*|__/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^[-•*]\s+/, "");
  if (out.toLowerCase().startsWith(title.trim().toLowerCase()))
    out = out
      .slice(title.trim().length)
      .replace(/^\s*[—–:.-]\s*/, "")
      .split(/\s-\s(?=[A-Z0-9])/)[0]!
      .trim();
  return out;
}

/** A headline without the time stamp some feeds append; the date is shown beside it anyway. */
export function cleanTitle(title: string) {
  return title.replace(/\s*·\s*[A-Z][a-z]{2} \d{1,2}, \d{4}\b.*$/, "").trim() || title;
}

const card = ({ sortAt: _s, impact: _i, ...rest }: BlogPost): BlogCard => ({
  ...rest,
  title: cleanTitle(rest.title),
});
const words = (t: string) => new Set(t.toLowerCase().match(/[a-z0-9]{4,}/g) ?? []);
/** Two headlines about the same event share most of their longer words. */
export function sameStory(a: string, b: string) {
  const x = words(a),
    y = words(b),
    small = Math.min(x.size, y.size);
  return small > 0 && [...x].filter((w) => y.has(w)).length / small > 0.4;
}

/** The newest high-impact posts, one per event. */
export function pickFeatured(
  posts: readonly BlogPost[],
  skip: string | undefined,
  n = 4,
): BlogPost[] {
  const out: BlogPost[] = [];
  for (const p of posts) {
    if (out.length === n) break;
    if (p.impact !== "High" || p.slug === skip || out.some((o) => sameStory(o.title, p.title)))
      continue;
    out.push(p);
  }
  return out;
}

export function blogPage(
  all: readonly BlogPost[],
  opts: { page: number; q: string; topic: string },
): BlogPage {
  const terms = opts.q.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const plain = !terms.length && !opts.topic;
  const hits = plain
    ? all
    : all.filter((p) => {
        if (opts.topic && p.topic !== opts.topic) return false;
        const text = `${p.title} ${p.description} ${p.source}`.toLowerCase();
        return terms.every((t) => text.includes(t));
      });
  // The newest post leads page 1 on its own, so every page still holds a full set of cards.
  const skip = plain && hits.length ? 1 : 0;
  const pages = Math.max(1, Math.ceil((hits.length - skip) / BLOG_PER_PAGE));
  const page = Math.min(Math.max(1, opts.page), pages);
  const front = plain && page === 1;
  const lead = front ? hits[0] : undefined;
  const counts = new Map<string, number>();
  for (const p of all) if (p.topic) counts.set(p.topic, (counts.get(p.topic) ?? 0) + 1);
  return {
    posts: hits.slice(skip + (page - 1) * BLOG_PER_PAGE, skip + page * BLOG_PER_PAGE).map(card),
    lead: lead ? card(lead) : null,
    featured: front ? pickFeatured(all, lead?.slug).map(card) : [],
    topics: [...counts].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count),
    total: all.length,
    matches: hits.length,
    page,
    pages,
  };
}

/** Newer and older neighbours of a post, and recent posts on its topic. */
export function around(all: readonly BlogPost[], slug: string) {
  const i = all.findIndex((p) => p.slug === slug);
  if (i < 0) return { newer: null, older: null, related: [] as BlogCard[] };
  const me = all[i]!;
  const near = (p: BlogPost | undefined) => (p ? card(p) : null);
  const related = me.topic
    ? all
        .filter((p, k) => p.topic === me.topic && Math.abs(k - i) > 1)
        .sort(
          (a, b) =>
            Math.abs(Date.parse(a.sortAt) - Date.parse(me.sortAt)) -
            Math.abs(Date.parse(b.sortAt) - Date.parse(me.sortAt)),
        )
        .slice(0, 3)
        .map(card)
    : [];
  return { newer: near(all[i - 1]), older: near(all[i + 1]), related };
}

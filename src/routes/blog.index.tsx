import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { SiteLayout, meta } from "@/components/site/SiteLayout";
import { PageHeader } from "@/components/site/PageHeader";
import { fmt } from "@/components/site/IntelStoryContent";
import { getBlogPage } from "@/blog/blog.functions";
import type { BlogCard } from "@/blog/blog-list";
import "@/blog/blog.css";

type Search = { page?: number | undefined; q?: string | undefined; topic?: string | undefined };

export const Route = createFileRoute("/blog/")({
  validateSearch: (s: Record<string, unknown>): Search => {
    const page = Math.floor(Number(s["page"])),
      q = String(s["q"] ?? "")
        .trim()
        .slice(0, 120),
      topic = String(s["topic"] ?? "").slice(0, 80);
    return {
      ...(page > 1 && page < 10000 ? { page } : {}),
      ...(q ? { q } : {}),
      ...(topic ? { topic } : {}),
    };
  },
  loaderDeps: ({ search }) => search,
  loader: ({ deps }) =>
    getBlogPage({ data: { page: deps.page ?? 1, q: deps.q ?? "", topic: deps.topic ?? "" } }),
  headers: () => ({
    "Cache-Control": "public, max-age=0, s-maxage=300, stale-while-revalidate=3600",
  }),
  head: ({ match }) => {
    const { topic, q, page } = match.search as Search;
    const m = meta(
      `${topic ? `${topic} — ` : ""}Canton Signals Blog${page ? ` — Page ${page}` : ""}`,
      "Every Canton Signals article and briefing in one place: Canton Network news, registry-company updates and sourced briefings.",
    );
    return {
      ...m,
      meta: [...m.meta, ...(q ? [{ name: "robots", content: "noindex, follow" }] : [])],
    };
  },
  errorComponent: () => (
    <SiteLayout>
      <PageHeader
        eyebrow="Blog"
        primary="The blog did not load."
        lede="The article list could not be read just now. Reload the page to try again."
      />
    </SiteLayout>
  ),
  component: Blog,
});

function Meta({ p }: { p: BlogCard }) {
  return (
    <div className="bl-meta">
      {p.publishedAt && <span>{fmt(p.publishedAt)}</span>}
      {p.topic && <span className="bl-topic">{p.topic}</span>}
      {p.source && <span>{p.source}</span>}
    </div>
  );
}

function Blog() {
  const d = Route.useLoaderData();
  const { q, topic } = Route.useSearch();
  const navigate = useNavigate({ from: "/blog/" });
  const n = (x: number) => x.toLocaleString("en-US");
  const nums = [...new Set([1, d.page - 1, d.page, d.page + 1, d.pages])]
    .filter((x) => x >= 1 && x <= d.pages)
    .sort((a, b) => a - b);
  const filtered = !!(q || topic);
  return (
    <SiteLayout>
      <PageHeader
        eyebrow="Blog"
        primary="Canton Signals Blog."
        secondary="Articles and briefings."
        lede={`Every article and briefing from Canton Signals, newest first. ${n(d.total)} posts.`}
      />
      <div className="bl">
        {d.lead && (
          <section className="bl-front">
            <Link to="/blog/$slug" params={{ slug: d.lead.slug }} className="bl-lead">
              <span className="bl-kicker">Latest</span>
              <h2>{d.lead.title}</h2>
              {d.lead.description && <p>{d.lead.description}</p>}
              <Meta p={d.lead} />
            </Link>
            {!!d.featured.length && (
              <div className="bl-featured">
                <h2>Featured</h2>
                {d.featured.map((p) => (
                  <Link key={p.slug} to="/blog/$slug" params={{ slug: p.slug }}>
                    <b>{p.title}</b>
                    <Meta p={p} />
                  </Link>
                ))}
              </div>
            )}
          </section>
        )}
        <div className="bl-cols">
          <section aria-label="Posts">
            <h2 className="bl-h">
              {topic || (q ? "Search results" : d.page > 1 ? `Page ${n(d.page)}` : "More posts")}
            </h2>
            {filtered && (
              <p className="bl-note">
                {n(d.matches)} {d.matches === 1 ? "post" : "posts"}
                {q ? ` for “${q}”` : ""}.{" "}
                <Link to="/blog" search={{}}>
                  Show all posts
                </Link>
              </p>
            )}
            {d.posts.map((p) => (
              <Link key={p.slug} to="/blog/$slug" params={{ slug: p.slug }} className="bl-post">
                <h3>{p.title}</h3>
                {p.description && <p>{p.description}</p>}
                <Meta p={p} />
              </Link>
            ))}
            {!d.posts.length && !d.lead && (
              <p className="bl-note">No posts match. Try fewer words or another topic.</p>
            )}
            {d.pages > 1 && (
              <nav className="bl-pages" aria-label="Pages">
                {d.page > 1 && (
                  <Link
                    to="/blog"
                    search={{ q, topic, page: d.page - 1 > 1 ? d.page - 1 : undefined }}
                  >
                    Newer
                  </Link>
                )}
                {nums.map((x, k) => (
                  <span key={x}>
                    {k > 0 && x - nums[k - 1]! > 1 && <i>…</i>}
                    <Link
                      to="/blog"
                      search={{ q, topic, page: x > 1 ? x : undefined }}
                      aria-label={`Page ${x}`}
                      aria-current={x === d.page ? "page" : undefined}
                    >
                      {n(x)}
                    </Link>
                  </span>
                ))}
                {d.page < d.pages && (
                  <Link to="/blog" search={{ q, topic, page: d.page + 1 }}>
                    Older
                  </Link>
                )}
              </nav>
            )}
          </section>
          <aside>
            <form
              action="/blog"
              method="get"
              role="search"
              key={q ?? ""}
              onSubmit={(e) => {
                e.preventDefault();
                const v = String(new FormData(e.currentTarget).get("q") ?? "").trim();
                void navigate({ search: v ? { q: v, topic } : { topic } });
              }}
            >
              <label className="bl-h" htmlFor="bl-q">
                Search the blog
              </label>
              <div className="bl-search">
                <input id="bl-q" name="q" type="search" defaultValue={q ?? ""} maxLength={120} />
                <button type="submit">Search</button>
              </div>
            </form>
            <h2 className="bl-h">Topics</h2>
            <nav className="bl-topics" aria-label="Topics">
              {d.topics.map((t) => (
                <Link
                  key={t.name}
                  to="/blog"
                  search={{ topic: t.name }}
                  aria-current={t.name === topic ? "true" : undefined}
                >
                  <span>{t.name}</span>
                  <span>{n(t.count)}</span>
                </Link>
              ))}
            </nav>
          </aside>
        </div>
      </div>
    </SiteLayout>
  );
}

import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { LayoutGrid, List, Pin } from "lucide-react";
import { SiteLayout, meta } from "@/components/site/SiteLayout";
import { PageHeader } from "@/components/site/PageHeader";
import { fmt } from "@/components/site/IntelStoryContent";
import { getBlogPage } from "@/blog/blog.functions";
import type { BlogCard } from "@/blog/blog-list";
import "@/blog/blog.css";

type Search = {
  page?: number | undefined;
  q?: string | undefined;
  topic?: string | undefined;
  view?: "list" | undefined;
};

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
      ...(s["view"] === "list" ? { view: "list" as const } : {}),
    };
  },
  // Cards or list is only a layout, so switching never reads the posts again.
  loaderDeps: ({ search: { page, q, topic } }) => ({ page, q, topic }),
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

/** The research report kept under the latest story on the first page. */
const PINNED = {
  href: "/research/canton-ecosystem-intokenization",
  title: "Canton InTokenization: 2026 Year in Review and Outlook for 2027",
  text: "An independent review of tokenization on Canton: what is live, what is a pilot and what is scheduled for 2027.",
  image: "/media/blog/canton-intokenization",
};

function Pinned() {
  return (
    <a href={PINNED.href} className="bl-pin">
      <img
        src={`${PINNED.image}-720.webp`}
        srcSet={`${PINNED.image}-720.webp 720w, ${PINNED.image}-1280.webp 1280w`}
        sizes="(max-width: 720px) 100vw, 360px"
        width={1280}
        height={720}
        alt="Cover of the Canton InTokenization report"
      />
      <div>
        <span className="bl-kicker">
          <Pin size={14} aria-hidden="true" />
          Pinned research
        </span>
        <h2>{PINNED.title}</h2>
        <p>{PINNED.text}</p>
        <span className="bl-go">Read the report</span>
      </div>
    </a>
  );
}

/** Links differ only in their search, so the router may mark one as current only when all of it matches. */
const EXACT = { exact: true } as const;

function Meta({ p }: { p: BlogCard }) {
  return (
    <div className="bl-meta">
      {p.publishedAt && <time dateTime={p.publishedAt}>{fmt(p.publishedAt)}</time>}
      {p.source && <span>{p.source}</span>}
    </div>
  );
}

function Blog() {
  const d = Route.useLoaderData();
  const { q, topic, view } = Route.useSearch();
  const navigate = useNavigate({ from: "/blog/" });
  const n = (x: number) => x.toLocaleString("en-US");
  const nums = [...new Set([1, d.page - 1, d.page, d.page + 1, d.pages])]
    .filter((x) => x >= 1 && x <= d.pages)
    .sort((a, b) => a - b);
  const here = d.page > 1 ? d.page : undefined;
  return (
    <SiteLayout>
      <PageHeader
        eyebrow="Blog"
        primary="Canton Signals Blog."
        secondary="Articles and briefings."
        lede={`Canton Network news and sourced briefings, newest first. ${n(d.total)} posts.`}
      />
      <div className="bl">
        {d.lead && (
          <section className="bl-front" aria-label="Top stories">
            <div className="bl-main">
              <Link to="/blog/$slug" params={{ slug: d.lead.slug }} className="bl-lead">
                <span className="bl-kicker">Latest</span>
                <h2>{d.lead.title}</h2>
                {d.lead.description && <p>{d.lead.description}</p>}
                <Meta p={d.lead} />
              </Link>
              <Pinned />
            </div>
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
        {/* Not a section: the site fades sections in once 15% is on screen, which this list is too tall for on a phone. */}
        <div className="bl-all" role="region" aria-label="Posts">
          <div className="bl-bar">
            <h2 className="bl-h">{topic || (q ? "Search results" : "All posts")}</h2>
            <form
              action="/blog"
              method="get"
              role="search"
              key={q ?? ""}
              className="bl-search"
              onSubmit={(e) => {
                e.preventDefault();
                const v = String(new FormData(e.currentTarget).get("q") ?? "").trim();
                void navigate({ search: { q: v || undefined, topic, view }, resetScroll: false });
              }}
            >
              <input
                name="q"
                type="search"
                aria-label="Search the blog"
                placeholder="Search posts"
                defaultValue={q ?? ""}
                maxLength={120}
              />
              {topic && <input type="hidden" name="topic" value={topic} />}
              {view && <input type="hidden" name="view" value={view} />}
              <button type="submit">Search</button>
            </form>
            <nav className="bl-view" aria-label="Layout">
              <Link
                to="/blog"
                activeOptions={EXACT}
                search={{ q, topic, page: here }}
                resetScroll={false}
                replace
                aria-current={view ? undefined : "true"}
              >
                <LayoutGrid size={16} aria-hidden="true" />
                Cards
              </Link>
              <Link
                to="/blog"
                activeOptions={EXACT}
                search={{ q, topic, page: here, view: "list" }}
                resetScroll={false}
                replace
                aria-current={view ? "true" : undefined}
              >
                <List size={16} aria-hidden="true" />
                List
              </Link>
            </nav>
          </div>
          <nav className="bl-topics" aria-label="Topics">
            <Link
              to="/blog"
              activeOptions={EXACT}
              search={{ q, view }}
              resetScroll={false}
              aria-current={topic ? undefined : "true"}
            >
              All topics
            </Link>
            {d.topics.map((t) => (
              <Link
                key={t.name}
                to="/blog"
                activeOptions={EXACT}
                search={{ q, topic: t.name, view }}
                resetScroll={false}
                aria-current={t.name === topic ? "true" : undefined}
              >
                {t.name} <span>{n(t.count)}</span>
              </Link>
            ))}
          </nav>
          {(q || topic) && (
            <p className="bl-note" role="status">
              {n(d.matches)} {d.matches === 1 ? "post" : "posts"}
              {q ? ` for “${q}”` : ""}.{" "}
              <Link to="/blog" activeOptions={EXACT} search={{ view }} resetScroll={false}>
                Clear filters
              </Link>
            </p>
          )}
          {!!d.posts.length && (
            <div className={view ? "bl-list" : "bl-grid"}>
              {d.posts.map((p) => (
                <Link key={p.slug} to="/blog/$slug" params={{ slug: p.slug }} className="bl-post">
                  {p.topic && <span className="bl-topic">{p.topic}</span>}
                  <div className="bl-text">
                    <h3>{p.title}</h3>
                    {p.description && <p>{p.description}</p>}
                  </div>
                  <Meta p={p} />
                </Link>
              ))}
            </div>
          )}
          {!d.posts.length && !d.lead && (
            <p className="bl-note">No posts match. Try fewer words or another topic.</p>
          )}
          {d.pages > 1 && (
            <nav className="bl-pages" aria-label="Pages">
              {d.page > 1 && (
                <Link
                  to="/blog"
                  activeOptions={EXACT}
                  search={{ q, topic, view, page: d.page - 1 > 1 ? d.page - 1 : undefined }}
                >
                  Newer
                </Link>
              )}
              {nums.map((x, k) => (
                <span key={x}>
                  {k > 0 && x - nums[k - 1]! > 1 && <i>…</i>}
                  <Link
                    to="/blog"
                    activeOptions={EXACT}
                    search={{ q, topic, view, page: x > 1 ? x : undefined }}
                    aria-label={`Page ${x}`}
                    aria-current={x === d.page ? "page" : undefined}
                  >
                    {n(x)}
                  </Link>
                </span>
              ))}
              {d.page < d.pages && (
                <Link
                  to="/blog"
                  activeOptions={EXACT}
                  search={{ q, topic, view, page: d.page + 1 }}
                >
                  Older
                </Link>
              )}
            </nav>
          )}
        </div>
      </div>
    </SiteLayout>
  );
}

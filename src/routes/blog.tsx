import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { SiteLayout, meta } from "@/components/site/SiteLayout";
import { Input } from "@/components/ui/input";
import { feedSlug } from "@/lib/feed-slug";
import { KIND, fmt, type IntelItem } from "@/components/site/IntelStoryContent";
import SNAPSHOT from "@/lib/published-intel-snapshot";
import { mergeFeedItems, watchFeedItems } from "@/lib/feed-refresh";
import { PageHeader } from "@/components/site/PageHeader";

export const Route = createFileRoute("/blog")({
  head: () => meta("Canton Signals Blog — Canton Network News and Briefings", "Every Canton Signals article and briefing in one place: Canton Network news, registry-company updates and sourced briefings."),
  component: Blog,
});

const PER = 24;
const dateOf = (i: IntelItem) => i.published_at || i.fetched_at || "";
const notGithub = (list: IntelItem[]) => list.filter((i) => i.source_type !== "github").sort((a, b) => dateOf(b).localeCompare(dateOf(a)));

/** Blog: every non-GitHub signal as a "Related intelligence" style card, newest first. */
function Blog() {
  const [items, setItems] = useState<IntelItem[]>(() => notGithub(SNAPSHOT as IntelItem[]));
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  useEffect(() => {
    return watchFeedItems<IntelItem>((rows, partial) => setItems((current) => notGithub(partial ? mergeFeedItems(current, rows) : rows)));
  }, []);
  useEffect(() => setPage(1), [q]);
  const filtered = useMemo(() => { const s = q.trim().toLowerCase(); return s ? items.filter((i) => `${i.title} ${i.description || ""} ${i.host || ""}`.toLowerCase().includes(s)) : items; }, [items, q]);
  const pages = Math.max(1, Math.ceil(filtered.length / PER));
  const shown = filtered.slice((page - 1) * PER, page * PER);
  const nums = Array.from({ length: pages }, (_, i) => i + 1).filter((n) => n === 1 || n === pages || Math.abs(n - page) <= 1);
  const go = (n: number) => { setPage(n); window.scrollTo({ top: 0, behavior: "smooth" }); };
  return (
    <SiteLayout>
      <PageHeader eyebrow="Blog" primary="Canton Signals Blog." secondary="Articles and briefings." lede={`Every article and briefing from Canton Signals, newest first. ${filtered.length.toLocaleString("en-US")} articles.`} />
      <section className="site-sec">
        <div style={{ maxWidth: 480, margin: "24px 0 28px" }}><Input type="search" placeholder="Search articles" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search articles" /></div>
        <h2 className="sr-only">Latest Canton Signals articles</h2>
        <div className="blog-grid">
          {shown.map((r) => (
            <Link key={r.id} to="/signals/$slug" params={{ slug: feedSlug(r.title || "") }} className="intel-related-item">
              <div className="irc-meta"><span>{r.host || "Source"}</span><span>{KIND[r.source_type] || r.source_type}</span></div>
              <b>{r.title}</b>
              {r.description && <p>{r.description}</p>}
              <div className="irc-foot"><span>Canton Signals</span><span>{fmt(dateOf(r))}</span></div>
            </Link>
          ))}
        </div>
        {!shown.length && <p className="site-p">No articles match your search.</p>}
        {pages > 1 && (
          <nav className="blog-pages" aria-label="Pages">
            <button type="button" disabled={page === 1} onClick={() => go(page - 1)}>Prev</button>
            {nums.map((n, k) => <span key={n} style={{ display: "contents" }}>{k > 0 && n - nums[k - 1]! > 1 && <span>…</span>}<button type="button" aria-current={n === page ? "page" : undefined} onClick={() => go(n)}>{n}</button></span>)}
            <button type="button" disabled={page === pages} onClick={() => go(page + 1)}>Next</button>
          </nav>
        )}
      </section>
    </SiteLayout>
  );
}

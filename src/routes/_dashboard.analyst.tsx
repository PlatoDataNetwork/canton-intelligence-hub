import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo } from "react";
import { AgentChat } from "@/agent/AgentChat";
import { feedSlug } from "@/lib/feed-slug";
import { SNAP, KIND, fmt } from "@/intelligence-app/shared";
import { PageHeader } from "@/components/site/PageHeader";

// Analyst page inside the dashboard: the same cited, streaming chat as /ask,
// rendered in the dashboard shell so the left menu stays put.

const T = "Analyst — Canton Signals";
const D = "Ask the Canton analyst about companies, validators, GitHub activity, white papers and news — every answer cited.";

export const Route = createFileRoute("/_dashboard/analyst")({
  head: () => ({ meta: [{ title: T }, { name: "description", content: D }, { property: "og:title", content: T }, { property: "og:description", content: D }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  ssr: false,
  component: AnalystPage,
});

export function AnalystPage() {
  // Latest Signal Feed stories, newest first — same cards as the story pages.
  const related = useMemo(
    () =>
      [...SNAP]
        .sort((a, b) => String(b.published_at || b.fetched_at).localeCompare(String(a.published_at || a.fetched_at)))
        .slice(0, 6),
    [],
  );
  return (
    <main className="ana-page owa-dash">
      <PageHeader as="header" className="page-head-inset" eyebrow="Analyst" primary="Ask the Analyst." secondary="Every claim cited." lede="Answers from the Canton registry, GitHub activity, white papers and the live web — every claim cited." />
      <div className="ana-body">
        <div className="ana-chat">
          <AgentChat persist />
        </div>
        {related.length > 0 && (
          <aside className="intel-related ana-related" aria-label="Related intelligence">
            <h2>Related intelligence</h2>
            {related.map((r) => (
              <Link key={r.id} to="/intelligence/$slug" params={{ slug: feedSlug(r.title || "") }} className="intel-related-item">
                <div className="irc-meta"><span>{r.host || "Source"}</span><span>{KIND[r.source_type] || r.source_type}</span></div>
                <b>{r.title}</b>
                {r.description && <p>{r.description}</p>}
                <div className="irc-foot"><span>Canton Signals</span><span>{fmt(r.published_at || r.fetched_at)}</span></div>
              </Link>
            ))}
          </aside>
        )}
      </div>
    </main>
  );
}

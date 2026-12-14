import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo } from "react";

import { SiteLayout, meta } from "@/components/site/SiteLayout";
import { AgentChat } from "@/agent/AgentChat";
import { feedSlug } from "@/lib/feed-slug";
import { SNAP, KIND, fmt } from "@/intelligence-app/shared";
import { PageHeader } from "@/components/site/PageHeader";

// Full-height Ask the Analyst page: the same streaming chat as the floating Agent panel, with cited sources.

export const Route = createFileRoute("/ask")({
  head: () =>
    meta(
      "Ask the Analyst — Canton Signals",
      "Chat with the Canton Signals analyst: answers from the project registry, GitHub activity, white papers and the live web, with cited sources.",
    ),
  component: AskPage,
});

function AskPage() {
  // Latest Signal Feed stories, newest first — same cards as the story pages.
  const related = useMemo(
    () =>
      [...SNAP]
        .sort((a, b) => String(b.published_at || b.fetched_at).localeCompare(String(a.published_at || a.fetched_at)))
        .slice(0, 6),
    [],
  );
  return (
    <SiteLayout>
      <div className="owa-page">
        <div className="owa-page-in">
          <PageHeader as="header" className="page-head-inset" eyebrow="Analyst" primary="Ask the Analyst." secondary="Every claim cited." lede="Answers from the Canton registry, GitHub activity, white papers and the live web — every claim cited." />
          <div className="owa-body">
            <AgentChat persist />
            {related.length > 0 && (
              <aside className="intel-related owa-related" aria-label="Related intelligence">
                <h2>Related intelligence</h2>
                {related.map((r) => (
                  <Link key={r.id} to="/signals/$slug" params={{ slug: feedSlug(r.title || "") }} className="intel-related-item">
                    <div className="irc-meta"><span>{r.host || "Source"}</span><span>{KIND[r.source_type] || r.source_type}</span></div>
                    <b>{r.title}</b>
                    {r.description && <p>{r.description}</p>}
                    <div className="irc-foot"><span>Canton Signals</span><span>{fmt(r.published_at || r.fetched_at)}</span></div>
                  </Link>
                ))}
              </aside>
            )}
          </div>
        </div>
      </div>
    </SiteLayout>
  );
}

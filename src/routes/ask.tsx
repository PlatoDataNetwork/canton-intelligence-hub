import { createFileRoute } from "@tanstack/react-router";

import { SiteLayout, meta } from "@/components/site/SiteLayout";
import { AgentChat } from "@/agent/AgentChat";

// Full-height Ask the Analyst page: the same streaming chat as the floating Agent panel, with cited sources.

export const Route = createFileRoute("/ask")({
  head: () =>
    meta(
      "Ask the Analyst — Canton Signals",
      "Chat with the Canton Open Intelligence analyst: answers from the project registry, GitHub activity, white papers and the live web, with cited sources.",
    ),
  component: AskPage,
});

function AskPage() {
  return (
    <SiteLayout>
      <div className="owa-page">
        <div className="owa-page-in">
          <header className="owa-page-head">
            <h1>Ask the Analyst</h1>
            <p>
              Answers from the Canton registry, GitHub activity, white papers and the live web — every claim cited.
            </p>
          </header>
          <AgentChat persist />
        </div>
      </div>
    </SiteLayout>
  );
}

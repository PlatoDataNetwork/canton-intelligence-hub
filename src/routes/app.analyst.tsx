import { createFileRoute } from "@tanstack/react-router";
import { AgentChat } from "@/agent/AgentChat";

// Analyst page inside the dashboard: the same cited, streaming chat as /ask,
// rendered in the dashboard shell so the left menu stays put.

const T = "Analyst — Canton Open Intelligence";
const D = "Ask the Canton analyst about companies, validators, GitHub activity, white papers and news — every answer cited.";

export const Route = createFileRoute("/app/analyst")({
  head: () => ({ meta: [{ title: T }, { name: "description", content: D }, { property: "og:title", content: T }, { property: "og:description", content: D }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  ssr: false,
  component: AnalystPage,
});

function AnalystPage() {
  return (
    <main className="ana-page owa-dash">
      <header className="ana-head">
        <div className="eyebrow">Analyst</div>
        <h1>Ask the Analyst</h1>
        <p>Answers from the Canton registry, GitHub activity, white papers and the live web — every claim cited.</p>
      </header>
      <div className="ana-chat">
        <AgentChat persist />
      </div>
    </main>
  );
}

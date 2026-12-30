import { createFileRoute } from "@tanstack/react-router";
import { LearnPage } from "@/apps/learn/LearnPage";
import { GUIDES } from "@/apps/learn/guides";
import { pageHead } from "@/apps/ui";

export const Route = createFileRoute("/_dashboard/learn")({
  validateSearch: (s: Record<string, unknown>): { guide?: string | undefined } => (typeof s["guide"] === "string" && GUIDES.some((g) => g.slug === s["guide"]) ? { guide: s["guide"] } : { guide: undefined }),
  head: ({ match }) => {
    const g = GUIDES.find((x) => x.slug === match.search.guide);
    return pageHead(g ? `${g.title} — Learn DeFi | Canton Signals` : "Learn DeFi on Canton: step-by-step guides — Canton Signals", g?.summary ?? "Source-checked guides to privacy, Canton Coin fees, atomic settlement, governance and building on the Canton Network.");
  },
  component: Page,
});
function Page() { const { guide } = Route.useSearch(); return <LearnPage {...(guide ? { slug: guide } : {})} />; }

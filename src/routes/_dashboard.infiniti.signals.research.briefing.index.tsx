import { createFileRoute } from "@tanstack/react-router";
import { BriefingIndex } from "@/briefings/BriefingIndex";
import { browseSearch } from "@/briefings/browse";
import { listBriefings } from "@/briefings/briefing.functions";

const title = "Canton company briefings | Canton Signals", description = "One-page briefings on 100 Canton Network companies: what each does, its network roles, key facts and latest coverage, with a PDF of each.";
const url = "https://canton.w3ai.io/infiniti/signals/research/briefing";
export const Route = createFileRoute("/_dashboard/infiniti/signals/research/briefing/")({
  validateSearch: (search: Record<string, unknown>) => browseSearch(search),
  loader: () => listBriefings(),
  staleTime: 600_000,
  head: () => ({ meta: [{ title }, { name: "description", content: description }, { property: "og:title", content: title }, { property: "og:description", content: description }, { property: "og:url", content: url }], links: [{ rel: "canonical", href: url }] }),
  component: Page,
});

function Page() {
  return <BriefingIndex rows={Route.useLoaderData()} />;
}

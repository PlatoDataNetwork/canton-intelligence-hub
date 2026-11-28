import { createFileRoute } from "@tanstack/react-router";

import { SignalsV2List, type V2Search } from "@/components/signals-v2/SignalsV2";
import { listSignalsV2 } from "@/lib/signals-v2.functions";
import { v2SearchSchema } from "@/components/signals-v2/search";

export const Route = createFileRoute("/_dashboard/signals-v2/")({
  validateSearch: v2SearchSchema,
  loaderDeps: ({ search }) => search,
  loader: ({ deps }) => listSignalsV2({ data: deps }),
  head: () => ({ meta: [{ title: "Canton Intelligence Feed — Signals V2 | Canton Signals" }, { name: "description", content: "Original, source-attributed intelligence on Canton Network institutions, tokenization, governance and technology." }, { property: "og:title", content: "Canton Intelligence Feed — Signals V2" }, { property: "og:description", content: "Original, source-attributed intelligence on the Canton Network, linked to every original publisher." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  component: Page,
});
function Page() {
  const data = Route.useLoaderData();
  const search = Route.useSearch() as V2Search;
  return <SignalsV2List data={data} search={search} base="/signals-v2" />;
}

import { createFileRoute } from "@tanstack/react-router";
import { AnalystDesk } from "@/analyst-desk/AnalystDesk";

const T = "Analyst — Canton Signals";
const D = "Ask anything about the Canton Network. The Analyst reads our Canton data and the live web together and links every claim to its source.";

export const Route = createFileRoute("/_dashboard/analyst")({
  head: () => ({ meta: [{ title: T }, { name: "description", content: D }, { property: "og:title", content: T }, { property: "og:description", content: D }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  ssr: false,
  component: AnalystDesk,
});

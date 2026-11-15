import { createFileRoute } from "@tanstack/react-router";
import { ExplorerPage } from "@/components/redesign/Explorer";

const T = "Canton Explorer — Canton Open Intelligence", D = "Live Canton Network statistics, transaction history and a searchable feed of transfers and ledger updates.";
export const Route = createFileRoute("/app/explorer")({
  head: () => ({ meta: [{ title: T }, { name: "description", content: D }, { property: "og:title", content: T }, { property: "og:description", content: D }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  ssr: false,
  component: ExplorerPage,
});

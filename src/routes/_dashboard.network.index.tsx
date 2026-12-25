import { createFileRoute } from "@tanstack/react-router";
import { NetworkApp } from "@/network/NetworkApp";

const title = "Canton Network Explorer — Canton Signals";
const description = "Explore Canton MainNet from headline numbers to single records: validators, transactions, transfers, governance votes, rewards and the companies behind them.";
export const Route = createFileRoute("/_dashboard/network/")({
  head: () => ({ meta: [{ title }, { name: "description", content: description }, { property: "og:title", content: title }, { property: "og:description", content: description }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  ssr: false,
  component: NetworkApp,
});

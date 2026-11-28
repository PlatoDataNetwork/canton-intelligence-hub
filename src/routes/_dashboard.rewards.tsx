import { createFileRoute } from "@tanstack/react-router";
import { RewardsBoard } from "@/rewards/RewardsBoard";

const T = "Infiniti Rewards — Canton Network Reward Programs";
const D = "Discover live and past reward campaigns from Canton Network companies, with reward summaries and links to each official program.";
export const Route = createFileRoute("/_dashboard/rewards")({
  head: () => ({ meta: [{ title: T }, { name: "description", content: D }, { property: "og:title", content: T }, { property: "og:description", content: D }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  component: RewardsBoard,
});

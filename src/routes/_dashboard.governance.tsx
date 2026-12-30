import { createFileRoute } from "@tanstack/react-router";
import { GovernancePage } from "@/apps/governance/GovernancePage";
import { pageHead } from "@/apps/ui";

export const Route = createFileRoute("/_dashboard/governance")({
  head: () => pageHead("Canton governance: votes and CIPs — Canton Signals", "Open and recent super validator votes on the Canton Network, official Canton Improvement Proposals with their status, and governance news."),
  component: GovernancePage,
});

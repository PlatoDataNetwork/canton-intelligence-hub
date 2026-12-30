import { createFileRoute } from "@tanstack/react-router";
import { LiveStatusPage } from "@/apps/live-status/LiveStatusPage";
import { pageHead } from "@/apps/ui";

export const Route = createFileRoute("/_dashboard/network-status")({
  // The router reads a bare round number as a number, and keeps a bad value unless it is set to undefined.
  validateSearch: (s: Record<string, unknown>): { q?: string | undefined } => (typeof s["q"] === "string" || typeof s["q"] === "number" ? { q: String(s["q"]).slice(0, 240) } : { q: undefined }),
  head: () => pageHead("Canton Network live status — Canton Signals", "Latest ledger update, round, validators and version on Canton MainNet, with a lookup for party IDs, update IDs and rounds."),
  component: Page,
});
function Page() { const { q } = Route.useSearch(); return <LiveStatusPage q={q ?? ""} />; }

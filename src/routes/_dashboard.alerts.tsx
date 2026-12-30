import { createFileRoute } from "@tanstack/react-router";
import { AlertsPage } from "@/apps/alerts/AlertsPage";
import { pageHead } from "@/apps/ui";

export const Route = createFileRoute("/_dashboard/alerts")({
  head: () => pageHead("Canton alerts: keywords, prices and network — Canton Signals", "Set alerts for Canton news keywords, Canton Coin and CIPX prices, and ledger activity. They are checked in your browser while the page is open."),
  component: AlertsPage,
});

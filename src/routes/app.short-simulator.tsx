import { createFileRoute } from "@tanstack/react-router";
import { ShortSimulator } from "@/components/dashboard/ShortSimulator";
import { meta } from "@/components/site/SiteLayout";

export const Route = createFileRoute("/app/short-simulator")({
  head: () => meta("CIP Whole-Basket Short Simulator — Canton Intelligence", "Hypothetical fixed-entry CIP basket short scenarios with collateral accounting, borrow assumptions, trading costs, equity charts and transparent historical data limitations."),
  component: ShortSimulator,
});
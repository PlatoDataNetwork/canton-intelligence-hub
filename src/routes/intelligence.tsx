import { createFileRoute } from "@tanstack/react-router";
import { meta } from "@/components/site/SiteLayout";
import { IntelligencePage } from "@/components/site/IntelligencePage";

export const Route = createFileRoute("/intelligence")({
  head: () => meta("Intelligence Archive — Canton Signals", "The latest Canton Network intelligence: filter signals by source, signal type and date, with grid and list views."),
  component: () => <IntelligencePage />,
});

import { createFileRoute } from "@tanstack/react-router";
import { IntelligencePage } from "@/components/site/IntelligencePage";

const T = "Intelligence — Terminal — Canton Signals";
const D = "Canton Signals inside the Terminal: the latest signals from Canton Network companies, their websites and their public code.";
export const Route = createFileRoute("/_dashboard/intelligence/")({
  head: () => ({ meta: [{ title: T }, { name: "description", content: D }, { property: "og:title", content: T }, { property: "og:description", content: D }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  component: () => <IntelligencePage app />,
});

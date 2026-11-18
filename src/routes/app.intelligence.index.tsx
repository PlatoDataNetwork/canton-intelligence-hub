import { createFileRoute } from "@tanstack/react-router";
import { IntelList } from "@/intelligence-app/IntelList";

const T = "Canton Intelligence — Terminal — CantonSignals";
const D = "Canton Intelligence inside the Terminal: the latest signals from Canton Network companies, their websites and their public code.";
export const Route = createFileRoute("/app/intelligence/")({
  head: () => ({ meta: [{ title: T }, { name: "description", content: D }, { property: "og:title", content: T }, { property: "og:description", content: D }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  component: IntelList,
});

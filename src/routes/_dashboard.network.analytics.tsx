import { createFileRoute } from "@tanstack/react-router";
import { SeoPage } from "@/seo/SeoPage";

const T = "SEO & AI Visibility — Terminal — Canton Signals";
const D = "How AI assistants and search engines see Canton Signals: AI visibility, prompts, competitors, citations, site audit and Google Analytics traffic.";
export const Route = createFileRoute("/_dashboard/network/analytics")({
  head: () => ({ meta: [{ title: T }, { name: "description", content: D }, { property: "og:title", content: T }, { property: "og:description", content: D }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  component: SeoPage,
});

import { createFileRoute, useLocation } from "@tanstack/react-router";
import { CantonFrame } from "@/components/CantonFrame";

export const Route = createFileRoute("/app/$")({
  head: () => ({
    meta: [
      { title: "Canton Open Intelligence" },
      { name: "description", content: "Research and analytics across the Canton ecosystem." },
      { property: "og:title", content: "Canton Open Intelligence" },
      { property: "og:description", content: "Research and analytics across the Canton ecosystem." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Page,
});

function Page() {
  const location = useLocation();
  const path = location.pathname.replace(/^\/app/, "") + (location.searchStr || "");
  return <CantonFrame initialPath={path} base="/app" />;
}

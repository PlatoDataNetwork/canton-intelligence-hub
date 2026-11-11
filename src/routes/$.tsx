import { createFileRoute, useLocation } from "@tanstack/react-router";
import { CantonFrame } from "@/components/CantonFrame";

export const Route = createFileRoute("/$")({
  head: () => ({
    meta: [
      { title: "Canton Open Intelligence" },
      { name: "description", content: "Research and analytics across the Canton ecosystem." },
      { property: "og:title", content: "Infiniti Signals — Vertical Intelligence for Canton Network" },
      { property: "og:description", content: "Vertical Intelligence. Vertical AI. Canton Network." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { property: "og:image", content: "https://canton-ecosystem-compass.lovable.app/og-image.png" },
      { name: "twitter:image", content: "https://canton-ecosystem-compass.lovable.app/og-image.png" },
    ],
  }),
  component: Page,
});

function Page() {
  const location = useLocation();
  return <CantonFrame initialPath={location.pathname + (location.searchStr || "")} />;
}

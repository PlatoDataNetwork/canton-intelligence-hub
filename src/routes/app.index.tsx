import { createFileRoute } from "@tanstack/react-router";
import { CantonFrame } from "@/components/CantonFrame";

export const Route = createFileRoute("/app/")({
  head: () => ({
    meta: [
      { title: "Dashboard — Canton Open Intelligence" },
      { name: "description", content: "Live research dashboard for every project in the Canton Network ecosystem." },
      { property: "og:title", content: "Dashboard — Canton Open Intelligence" },
      { property: "og:description", content: "Live research dashboard for every project in the Canton Network ecosystem." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { property: "og:image", content: "https://canton-ecosystem-compass.lovable.app/og-image.png?v=3" },
      { name: "twitter:image", content: "https://canton-ecosystem-compass.lovable.app/og-image.png?v=3" },
    ],
  }),
  component: () => <CantonFrame initialPath="" base="/app" />,
});

import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/app/")({
  head: () => ({
    meta: [
      { title: "Overview — Canton Signals Evidence Atlas" },
      { name: "description", content: "Explore the Canton ecosystem through current project statistics, utility rankings, adoption evidence and GitHub activity." },
      { property: "og:title", content: "Overview — Canton Signals Evidence Atlas" },
      { property: "og:description", content: "Current ecosystem figures, source dates, adoption evidence and developer activity in one Overview." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { property: "og:image", content: "https://canton.w3ai.io/og-image.jpg?v=5" },
      { name: "twitter:image", content: "https://canton.w3ai.io/og-image.jpg?v=5" },
    ],
  }),
  component: () => null,
});

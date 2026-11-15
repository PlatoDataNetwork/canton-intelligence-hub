import { createFileRoute } from "@tanstack/react-router";
import { WhitepapersIndex, libraryQuery } from "@/components/redesign/Content";

export const Route = createFileRoute("/app/whitepapers/")({
  head: () => ({
    meta: [
      { title: "Whitepapers — Canton Open Intelligence" },
      { name: "description", content: "Canton research and white papers from Canton and registry companies, with PDF downloads and original sources." },
      { property: "og:title", content: "Whitepapers — Canton Open Intelligence" },
      { property: "og:description", content: "Canton research and white papers from Canton and registry companies, with PDF downloads and original sources." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  // The library is a same-origin static file, so it is loaded in the browser.
  ssr: false,
  loader: ({ context }) => context.queryClient.ensureQueryData(libraryQuery),
  component: WhitepapersIndex,
  errorComponent: ({ error }) => <main><h1>Whitepapers</h1><p className="lede">{error instanceof Error ? error.message : "Could not load white papers."}</p></main>,
  notFoundComponent: () => <main><h1>Whitepapers</h1><p className="lede">Not found.</p></main>,
});


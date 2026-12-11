import { createFileRoute, redirect } from "@tanstack/react-router";
import { MediaLibrary } from "@/components/site/MediaLibrary";
import { VIDEOS, legacyVideoDestination } from "@/lib/video-catalog";

const title = "Media — Canton Signals";
const description = "Watch Canton in Tokenization and Canton Signals research videos.";

export const Route = createFileRoute("/video")({
  beforeLoad: ({ location }) => {
    const id = new URLSearchParams(location.searchStr).get("video");
    if (VIDEOS.some((video) => video.id === id)) {
      throw redirect({ href: legacyVideoDestination(location.searchStr), statusCode: 301 });
    }
  },
  head: () => ({
    meta: [{ title }, { name: "description", content: description }, { property: "og:title", content: title }, { property: "og:description", content: description }, { property: "og:type", content: "website" }, { property: "og:url", content: "https://canton.w3ai.io/video" }, { name: "twitter:card", content: "summary_large_image" }],
    links: [{ rel: "canonical", href: "https://canton.w3ai.io/video" }],
  }),
  component: MediaLibrary,
});

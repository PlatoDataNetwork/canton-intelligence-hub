import { createFileRoute } from "@tanstack/react-router";
import { HomePage } from "@/components/site/HomePage";
import deepdiveVideo from "@/assets/canton-deepdive.mp4.asset.json";

const VIDEO_URL = `https://canton-ecosystem-compass.lovable.app${deepdiveVideo.url}`;
const PAGE_URL = "https://canton.w3ai.io/deepdive";
const IMAGE = "https://canton.w3ai.io/og-image.jpg?v=5";
const TITLE = "Watch: Canton Signals Deep Dive";
const DESC = "A deep dive into Canton Signals — open source intelligence on every project building on the Canton Network. Open to everyone, free forever.";

// Shareable link for the deep dive video: the Home page with the video already playing on top.
export const Route = createFileRoute("/deepdive")({
  head: () => ({
    meta: [
      { title: `${TITLE} | Canton Signals` },
      { name: "description", content: DESC },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESC },
      { property: "og:url", content: PAGE_URL },
      { property: "og:type", content: "video.other" },
      { property: "og:image", content: IMAGE },
      { property: "og:video", content: VIDEO_URL },
      { property: "og:video:secure_url", content: VIDEO_URL },
      { property: "og:video:type", content: "video/mp4" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: TITLE },
      { name: "twitter:description", content: DESC },
      { name: "twitter:image", content: IMAGE },
    ],
    links: [{ rel: "canonical", href: PAGE_URL }],
  }),
  component: () => <HomePage video videoSrc={deepdiveVideo.url} videoShareUrl={PAGE_URL} />,
});

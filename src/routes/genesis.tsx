import { createFileRoute } from "@tanstack/react-router";
import { VIDEOS } from "@/lib/video-catalog";
import genesisCss from "@/components/site/genesis.css?url";

const video = VIDEOS[0];

export const Route = createFileRoute("/genesis")({
  head: () => ({
    meta: [
      { title: "Genesis — Canton Signals" },
      { name: "description", content: "Watch Canton ROS, the two-minute Canton Signals film, in an expanded video player." },
      { property: "og:title", content: "Genesis — Canton Signals" },
      { property: "og:description", content: "Watch the two-minute Canton ROS film from Canton Signals." },
      { property: "og:type", content: "video.other" },
      { property: "og:image", content: `https://canton.w3ai.io${video.poster}` },
      { name: "twitter:image", content: `https://canton.w3ai.io${video.poster}` },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "stylesheet", href: genesisCss }],
  }),
  component: GenesisPage,
});

function GenesisPage() {
  return (
    <main className="genesis-screen" aria-label="Genesis">
      <h1 className="sr-only">Genesis — Canton ROS</h1>
      <video
        className="genesis-video"
        aria-label="Canton ROS video"
        src={video.src}
        poster={video.poster}
        autoPlay
        muted
        playsInline
        controls
        preload="auto"
      >
        Your browser does not support video playback.
        <a href={video.src}>Open Canton ROS video</a>
      </video>
    </main>
  );
}
import { createFileRoute, notFound } from "@tanstack/react-router";
import { MediaLibrary } from "@/components/site/MediaLibrary";
import { VIDEOS, videoShareUrl } from "@/lib/video-catalog";

export const Route = createFileRoute("/media_/$videoId")({
  loader: ({ params }) => {
    const video = VIDEOS.find((entry) => entry.id === params.videoId);
    if (!video) throw notFound();
    return video;
  },
  head: ({ loaderData }) => {
    if (!loaderData) return { meta: [{ title: "Video not found — Canton Signals" }] };
    const tokenizationSocialText = "Canton Signals. Open Source Intelligence. Canton InTokenization. canton.w3ai.io";
    const title = loaderData.id === "canton-in-tokenization"
      ? tokenizationSocialText
      : `${loaderData.title} — Canton Signals`;
    const description = loaderData.id === "canton-in-tokenization"
      ? tokenizationSocialText
      : loaderData.publisher === "Infiniti Markets"
      ? `Watch ${loaderData.title}, a ${loaderData.duration} Infiniti Markets cartoon.`
      : `Watch ${loaderData.title}, a ${loaderData.duration} video from Canton Signals on the Canton Network.`;
    const url = videoShareUrl(loaderData.id);
    const image = `https://canton.w3ai.io${loaderData.poster}`;
    return {
      meta: [
        { title }, { name: "description", content: description },
        { property: "og:title", content: title }, { property: "og:description", content: description },
        { name: "twitter:title", content: title }, { name: "twitter:description", content: description },
        { property: "og:type", content: "video.other" }, { property: "og:url", content: url },
        { property: "og:image", content: image }, { name: "twitter:image", content: image },
        { name: "twitter:card", content: "summary_large_image" },
        { property: "og:video", content: `https://canton.w3ai.io${loaderData.src}` },
        { property: "og:video:type", content: "video/mp4" },
      ],
      links: [{ rel: "canonical", href: url }],
    };
  },
  component: () => <MediaLibrary active={Route.useLoaderData()} />,
});
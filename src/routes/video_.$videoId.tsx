import { createFileRoute, redirect } from "@tanstack/react-router";
import { videoPath } from "@/lib/video-catalog";

export const Route = createFileRoute("/video_/$videoId")({
  beforeLoad: ({ params, location }) => {
    throw redirect({ href: videoPath(params.videoId) + location.searchStr + location.hash, statusCode: 301 });
  },
});

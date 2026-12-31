import { createFileRoute, redirect } from "@tanstack/react-router";
import { legacyVideoDestination } from "@/lib/video-catalog";

export const Route = createFileRoute("/video")({
  beforeLoad: ({ location }) => {
    throw redirect({ href: legacyVideoDestination(location.searchStr) + location.hash, statusCode: 301 });
  },
});

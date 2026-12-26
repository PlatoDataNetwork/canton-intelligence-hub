import tokenizationVideo from "@/assets/canton-in-tokenization.mp4.asset.json";
import tokenizationCover from "@/assets/canton-intokenization-cover.jpg.asset.json";
import deepdiveVideo from "@/assets/canton-deepdive.mp4.asset.json";
import deepdiveCover from "@/assets/canton-deepdive-cover.jpg.asset.json";
import teaserCover from "@/assets/canton-teaser-cover.jpg.asset.json";
import teaserVideo from "@/assets/canton-signals-intro-1080.mp4.asset.json";
import introducingCover from "@/assets/introducing-canton-signals-cover.jpg.asset.json";

export const VIDEOS = [
  /* The ROS cut: opens on the italic InTokenization title card, identical to the orb-intro cut from
     0:06 on. Served from public/ because the uploaded asset is the pre-fix audio, whose music still
     carries the line that was taken out; this copy carries the repaired mix. */
  { id: "canton-intokenization-2min", title: "Canton ROS", src: "/media/video/canton-ros-2min.mp4", poster: tokenizationCover.url, duration: "2:00" },
  { id: "canton-in-tokenization", title: "Canton InTokenization", src: tokenizationVideo.url, poster: tokenizationCover.url, duration: "5:33" },
  { id: "deepdive", title: "Canton Signals Deep Dive", src: deepdiveVideo.url, poster: deepdiveCover.url, duration: "4:16" },
  { id: "teaser", title: "Canton Signals Teaser", src: teaserVideo.url, poster: teaserCover.url, duration: "1:00" },
  { id: "x", title: "Canton Signals X", src: "/media/video/CantonX.mp4", poster: introducingCover.url, duration: "0:40" },
] as const;

export type LibraryVideo = (typeof VIDEOS)[number];
export const videoPath = (id: string) => `/video/${encodeURIComponent(id)}`;
export const videoShareUrl = (id: string) => `https://canton.w3ai.io${videoPath(id)}`;

/** Keep previously shared query links working and retain campaign parameters. */
export function legacyVideoDestination(searchStr: string) {
  const search = new URLSearchParams(searchStr);
  const video = VIDEOS.find((entry) => entry.id === search.get("video"));
  search.delete("video");
  const query = search.toString();
  return `${video ? videoPath(video.id) : "/media"}${query ? `?${query}` : ""}`;
}
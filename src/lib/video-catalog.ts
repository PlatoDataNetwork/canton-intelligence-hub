import moneyVideo from "@/assets/contemporary-money.mp4.asset.json";
import moneyCover from "@/assets/contemporary-money-cover.jpg.asset.json";
import consensusVideo from "@/assets/contemporary-consensus.mp4.asset.json";
import consensusCover from "@/assets/contemporary-consensus-cover.jpg.asset.json";
import satoshiVideo from "@/assets/contemporary-satoshi.mp4.asset.json";
import satoshiCover from "@/assets/contemporary-satoshi-cover.jpg.asset.json";
import exchangeVideo from "@/assets/contemporary-exchange.mp4.asset.json";
import exchangeCover from "@/assets/contemporary-exchange-cover.jpg.asset.json";
import collectiblesVideo from "@/assets/contemporary-collectibles.mp4.asset.json";
import collectiblesCover from "@/assets/contemporary-collectibles-cover.jpg.asset.json";
import agentsVideo from "@/assets/contemporary-agents.mp4.asset.json";
import agentsCover from "@/assets/contemporary-agents-cover.jpg.asset.json";
import assetsVideo from "@/assets/contemporary-assets.mp4.asset.json";
import assetsCover from "@/assets/contemporary-assets-cover.jpg.asset.json";
import pivotVideo from "@/assets/contemporary-pivot.mp4.asset.json";
import pivotCover from "@/assets/contemporary-pivot-cover.jpg.asset.json";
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
  { id: "canton-intokenization-2min", title: "Canton ROS", src: "/media/video/canton-ros-2min.mp4", poster: tokenizationCover.url, publisher: "Canton Signals", duration: "2:00" },
  { id: "canton-in-tokenization", title: "Canton InTokenization", src: tokenizationVideo.url, poster: tokenizationCover.url, publisher: "Canton Signals", duration: "5:33" },
  { id: "deepdive", title: "Canton Signals Deep Dive", src: deepdiveVideo.url, poster: deepdiveCover.url, publisher: "Canton Signals", duration: "4:16" },
  { id: "teaser", title: "Canton Signals Teaser", src: teaserVideo.url, poster: teaserCover.url, publisher: "Canton Signals", duration: "1:00" },
  { id: "x", title: "Canton Signals X", src: "/media/video/CantonX.mp4", poster: introducingCover.url, publisher: "Canton Signals", duration: "0:40" },
  { id: "contemporary-canton", title: "Contemporary Canton", src: "/media/video/contemporary-canton.mp4", poster: "/media/video/contemporary-canton.jpg", publisher: "Infiniti Markets", duration: "1:06" },
  { id: "contemporary-money", title: "Contemporary Money", src: moneyVideo.url, poster: moneyCover.url, publisher: "Infiniti Markets", duration: "1:06" },
  { id: "contemporary-consensus", title: "Contemporary Consensus", src: consensusVideo.url, poster: consensusCover.url, publisher: "Infiniti Markets", duration: "1:06" },
  { id: "contemporary-satoshi", title: "Contemporary Satoshi", src: satoshiVideo.url, poster: satoshiCover.url, publisher: "Infiniti Markets", duration: "1:09" },
  { id: "contemporary-exchange", title: "Contemporary Exchange", src: exchangeVideo.url, poster: exchangeCover.url, publisher: "Infiniti Markets", duration: "1:06" },
  { id: "contemporary-collectibles", title: "Contemporary Collectibles", src: collectiblesVideo.url, poster: collectiblesCover.url, publisher: "Infiniti Markets", duration: "1:03" },
  { id: "contemporary-agents", title: "Contemporary Agents", src: agentsVideo.url, poster: agentsCover.url, publisher: "Infiniti Markets", duration: "1:01" },
  { id: "contemporary-assets", title: "Contemporary Assets", src: assetsVideo.url, poster: assetsCover.url, publisher: "Infiniti Markets", duration: "1:03" },
  { id: "contemporary-pivot", title: "Contemporary Pivot", src: pivotVideo.url, poster: pivotCover.url, publisher: "Infiniti Markets", duration: "1:04" },
  { id: "contemporary-bitcoin", title: "Contemporary Bitcoin", src: "https://markets.w3ai.io/media/video/contemporary-bitcoin.mp4", poster: "https://markets.w3ai.io/media/video/contemporary-bitcoin.jpg", publisher: "Infiniti Markets", duration: "1:07" },
  { id: "contemporary-meat", title: "Contemporary Meat", src: "https://markets.w3ai.io/media/video/contemporary-meat.mp4", poster: "https://markets.w3ai.io/media/video/contemporary-meat.jpg", publisher: "Infiniti Markets", duration: "0:54" },
  { id: "contemporary-cardano", title: "Contemporary Cardano", src: "https://cardano.w3ai.io/media/video/contemporary-cardano.mp4", poster: "https://cardano.w3ai.io/media/video/contemporary-cardano.jpg", publisher: "Infiniti Markets", duration: "1:06" },
  { id: "contemporary-solana", title: "Contemporary Solana", src: "https://solana.w3ai.io/media/video/contemporary-solana.mp4", poster: "https://solana.w3ai.io/media/video/contemporary-solana.jpg", publisher: "Infiniti Markets", duration: "1:06" },
  { id: "contemporary-casper", title: "Contemporary Casper", src: "https://casper.w3ai.io/media/video/contemporary-casper.mp4", poster: "https://casper.w3ai.io/media/video/contemporary-casper.jpg", publisher: "Infiniti Markets", duration: "1:07" },
  { id: "contemporary-bittensor", title: "Contemporary Bittensor", src: "https://tao.w3ai.io/media/video/contemporary-bittensor.mp4", poster: "https://tao.w3ai.io/media/video/contemporary-bittensor.jpg", publisher: "Infiniti Markets", duration: "1:05" },
  { id: "contemporary-avalanche", title: "Contemporary Avalanche", src: "https://avax.w3ai.io/media/video/contemporary-avalanche.mp4", poster: "https://avax.w3ai.io/media/video/contemporary-avalanche.jpg", publisher: "Infiniti Markets", duration: "1:04" },
] as const;

export type LibraryVideo = (typeof VIDEOS)[number];
export const videoPath = (id: string) => `/media/${encodeURIComponent(id)}`;
export const videoShareUrl = (id: string) => `https://canton.w3ai.io${videoPath(id)}`;

/** Keep previously shared query links working and retain campaign parameters. */
export function legacyVideoDestination(searchStr: string) {
  const search = new URLSearchParams(searchStr);
  const video = VIDEOS.find((entry) => entry.id === search.get("video"));
  search.delete("video");
  const query = search.toString();
  return `${video ? videoPath(video.id) : "/media"}${query ? `?${query}` : ""}`;
}
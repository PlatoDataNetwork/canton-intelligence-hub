import orbit from "@/assets/social-briefing/signal-orbit.jpeg.asset.json";
import tradingGreen from "@/assets/social-briefing/trading-floor-green.jpeg.asset.json";
import tradingNeon from "@/assets/social-briefing/trading-floor-neon.webp.asset.json";
import tradingMono from "@/assets/social-briefing/trading-floor-monochrome.jpeg.asset.json";
import dataCenter from "@/assets/social-briefing/data-center.jpeg.asset.json";
import eagleSilver from "@/assets/social-briefing/eagle-silver.jpeg.asset.json";
import eagleMagenta from "@/assets/social-briefing/eagle-magenta.webp.asset.json";
import eagleGreen from "@/assets/social-briefing/eagle-green.webp.asset.json";
import clip from "@/assets/social-briefing/briefing-clip.mp4.asset.json";
import motion from "@/assets/social-briefing/briefing-motion.mp4.asset.json";
import motionOriginal from "@/assets/social-briefing/briefing-motion-original.mov.asset.json";

/** Supplied artwork is illustrative, not evidence of the event being reported. */
export const SOCIAL_BRIEFING_IMAGES = [
  { id: "signal-orbit", asset: orbit, label: "Green signal orbit" },
  { id: "trading-green", asset: tradingGreen, label: "Green trading-floor artwork" },
  { id: "trading-neon", asset: tradingNeon, label: "Neon trading-floor artwork" },
  { id: "trading-monochrome", asset: tradingMono, label: "Monochrome trading-floor artwork" },
  { id: "data-center", asset: dataCenter, label: "Data-center artwork" },
  { id: "eagle-silver", asset: eagleSilver, label: "Silver eagle artwork" },
  { id: "eagle-magenta", asset: eagleMagenta, label: "Magenta eagle artwork" },
  { id: "eagle-green", asset: eagleGreen, label: "Green eagle artwork" },
] as const;

// Video delivery is separate from the image rotation until channel support is verified.
export const SOCIAL_BRIEFING_VIDEOS = [
  { id: "briefing-clip", asset: clip },
  { id: "briefing-motion", asset: motion, original: motionOriginal },
] as const;

/** Use a durable delivery sequence in the future publisher, not wall-clock randomness. */
export function socialBriefingImage(sequence: number) {
  if (!Number.isSafeInteger(sequence) || sequence < 0) {
    throw new Error("An image rotation sequence must be a nonnegative safe integer.");
  }
  const image = SOCIAL_BRIEFING_IMAGES[sequence % SOCIAL_BRIEFING_IMAGES.length];
  if (!image) throw new Error("No briefing image is available.");
  return image;
}
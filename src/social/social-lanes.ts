import { z } from "zod";

/** The X operating model, in order: find the account, read it, then account for what we published. */
export const SOCIAL_LANES = ["Pulse", "Identify", "Tracking", "Publishing"] as const;
export type SocialLane = (typeof SOCIAL_LANES)[number];

export const socialSearchSchema = z.object({
  tab: z.string().optional(), q: z.string().optional(), posture: z.string().optional(),
  channel: z.string().optional(), focus: z.string().optional(), tracked: z.string().optional(),
  sort: z.string().optional(),
  type: z.string().optional(), scope: z.string().optional(), organization: z.string().optional(),
});
export type SocialSearch = z.infer<typeof socialSearchSchema>;

export const socialLaneSlug = (lane: SocialLane) => lane.toLowerCase();
export function socialLaneFromSlug(value?: string): SocialLane {
  return SOCIAL_LANES.find((lane) => socialLaneSlug(lane) === value?.toLowerCase()) ?? "Pulse";
}

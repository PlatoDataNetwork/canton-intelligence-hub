import { z } from "zod";

/** Body of POST /api/public/research-search. */
export const researchSearchBody = z.object({
  question: z.string().min(1).max(500),
  // The rail queues a deep set and pages through it on the client; You.com allows 1-100 per call.
  count: z.number().int().min(1).max(100).optional(),
  offset: z.number().int().min(0).max(9).optional(),
  // How far back to look. Left out, it stays the last month, as every earlier caller expects.
  freshness: z.enum(["month", "year"]).optional(),
});
export type ResearchFreshness = NonNullable<z.infer<typeof researchSearchBody>["freshness"]>;

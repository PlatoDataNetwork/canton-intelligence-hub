import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { feedStoryShare } from "@/lib/server/feed-story.server";

/** Headline, summary and image for a story's link preview: ok, missing (no public page) or error (lookup failed or too slow). */
export const getFeedStoryShare = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) => z.object({ slug: z.string().min(1).max(120) }).parse(d))
  .handler(async ({ data }) => feedStoryShare(data.slug));

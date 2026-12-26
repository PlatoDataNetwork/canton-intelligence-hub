import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { findFeedStory } from "@/lib/server/feed-story.server";
import { socialSummary } from "@/lib/story-social-meta";

/** Headline, summary and image for a story's link preview; null when the story has no public page. */
export const getFeedStoryShare = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) => z.object({ slug: z.string().min(1).max(120) }).parse(d))
  .handler(async ({ data }) => {
    const r = await findFeedStory(data.slug).catch(() => null);
    if (!r || r.status !== "ok") return null;
    const title = String(r.item.title ?? "").trim();
    if (!title) return null;
    const meta = (r.item.meta ?? {}) as Record<string, unknown>;
    const image = typeof meta["image"] === "string" ? (meta["image"] as string) : null;
    return { title, summary: socialSummary(r.item.description), image, sourceType: r.item.source_type };
  });

import { createServerFn } from "@tanstack/react-start";
import type { FeedList, FeedStory } from "@/lib/feed/feed-list.functions";

/* Data entry points for the /intelligence pages, kept separate from /feed so either can be customised alone.
   Both currently read the same stored Canton stories. */
export const getIntelligenceList = createServerFn({ method: "GET" }).handler(async (): Promise<FeedList> => {
  const { readyCards } = await import("@/lib/feed/feed-list.functions");
  return readyCards();
});

export const getIntelligenceStory = createServerFn({ method: "GET" })
  .inputValidator((d: { slug: string }) => ({ slug: String(d?.slug || "").slice(0, 200) }))
  .handler(async ({ data }): Promise<FeedStory> => {
    const { getFeedStory } = await import("@/lib/feed/feed-list.functions");
    return getFeedStory({ data });
  });

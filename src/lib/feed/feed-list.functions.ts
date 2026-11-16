import { createServerFn } from "@tanstack/react-start";

/* Browser-safe entry points for the Feed data. The implementation lives in
   ./feed-list.server (server-only), so this module never pulls server imports
   into the client bundle. */
export type { FeedCard, FeedList, FeedStory } from "./feed-list.server";

export const getFeedList = createServerFn({ method: "GET" }).handler(async () => {
  const { readyCards } = await import("./feed-list.server");
  return readyCards();
});

export const getFeedStory = createServerFn({ method: "GET" })
  .inputValidator((d: { slug: string }) => ({ slug: String(d?.slug || "").slice(0, 200) }))
  .handler(async ({ data }) => {
    const { storyFor } = await import("./feed-list.server");
    return storyFor(data);
  });

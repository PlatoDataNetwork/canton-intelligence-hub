import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { findFeedStory } from "@/lib/server/feed-story.server";
import type { IntelArticle, IntelItem } from "@/components/site/IntelStoryContent";
import { around, blogPage } from "./blog-list";
import { allPosts } from "./blog.server";

export const getBlogPage = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) =>
    z
      .object({
        page: z.number().int().min(1).max(9999),
        q: z.string().max(120),
        topic: z.string().max(80),
      })
      .parse(d),
  )
  .handler(async ({ data }) => blogPage(await allPosts(), data));

/** One post with its full text, its neighbours and related posts. */
export const getBlogPost = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) => z.object({ slug: z.string().min(1).max(120) }).parse(d))
  .handler(async ({ data }) => {
    const [story, posts] = await Promise.all([
      findFeedStory(data.slug),
      allPosts().catch(() => []),
    ]);
    if (story.status === "error") throw new Error("This post could not be read right now.");
    if (story.status === "missing" || !story.article) return null;
    const { item, article } = story;
    const meta = (item.meta ?? {}) as Record<string, unknown>;
    const text = (v: unknown) => (typeof v === "string" ? v : undefined);
    const view: IntelItem = {
      id: item.id,
      url: item.url,
      title: item.title ?? "",
      description: item.description,
      host: item.host,
      source_type: item.source_type,
      published_at: item.published_at,
      fetched_at: item.fetched_at,
      meta: {
        source_name: text(meta["source_name"]) ?? null,
        source_url: text(meta["source_url"]) ?? null,
        source_links: Array.isArray(meta["source_links"])
          ? (meta["source_links"] as { source?: string; url?: string }[]).map((l) => ({
              source: String(l?.source ?? ""),
              url: String(l?.url ?? ""),
            }))
          : [],
      },
    };
    const body: IntelArticle = {
      markdown: article.markdown,
      sourceUrl: text(article["sourceUrl"]),
      author: text(article["author"]),
      truncated: article["truncated"] === true,
    };
    const topic =
      text((meta["intel"] as Record<string, unknown> | undefined)?.["category"]) ?? null;
    return {
      item: view,
      article: body,
      topic,
      image: text(meta["image"]) ?? null,
      ...around(posts, data.slug),
    };
  });

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { hasArticleBody } from "./feed-publication";

// Reads the stored rewrite for a feed story during page load, so the article renders immediately.
export const getIntelArticle = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) => z.object({ url: z.string().url().max(1500) }).parse(d))
  .handler(async ({ data }) => {
    try {
      const { createClient } = await import("@supabase/supabase-js");
      const url = process.env["SUPABASE_URL"] || import.meta.env["VITE_SUPABASE_URL"];
      const key = process.env["SUPABASE_PUBLISHABLE_KEY"] || import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"];
      const sb = createClient(url as string, key as string, { auth: { persistSession: false } });
      const { data: row } = await sb.rpc("get_feed_article", { _url: data.url });
      const a = row as Record<string, unknown> | null;
      if (!hasArticleBody(a)) return null;
      return { markdown: a["markdown"], sourceUrl: typeof a["sourceUrl"] === "string" ? a["sourceUrl"] : undefined, truncated: !!a["truncated"] };
    } catch (e) {
      console.error("intel article read failed", e);
      return null;
    }
  });

// Finds a story newer than the built-in list by its slug (recent rows only, small columns),
// then reads its stored rewrite — one server round trip instead of downloading the whole feed.
export const getIntelStoryBySlug = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) => z.object({ slug: z.string().min(1).max(120) }).parse(d))
  .handler(async ({ data }) => {
    try {
      const [{ createClient }, { findIntelStory }] = await Promise.all([import("@supabase/supabase-js"), import("@/lib/server/intel-story.server")]);
      const url = process.env["SUPABASE_URL"] || import.meta.env["VITE_SUPABASE_URL"];
      const key = process.env["SUPABASE_PUBLISHABLE_KEY"] || import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"];
      const sb = createClient(url as string, key as string, { auth: { persistSession: false } });
      return await findIntelStory(sb, data.slug);
    } catch (e) {
      console.error("intel story lookup failed", e);
      return null;
    }
  });

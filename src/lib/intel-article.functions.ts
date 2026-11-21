import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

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
      if (!a || typeof a["markdown"] !== "string") return null;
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
      const { createClient } = await import("@supabase/supabase-js");
      const { feedSlug } = await import("@/lib/feed-slug");
      const url = process.env["SUPABASE_URL"] || import.meta.env["VITE_SUPABASE_URL"];
      const key = process.env["SUPABASE_PUBLISHABLE_KEY"] || import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"];
      const sb = createClient(url as string, key as string, { auth: { persistSession: false } });
      const cols = "id,url,title,description,host,source_type,published_at,fetched_at,meta";
      const pages = await Promise.all([0, 1000, 2000, 3000, 4000].map((a) => sb.from("feed_items").select(cols).order("fetched_at", { ascending: false, nullsFirst: false }).order("id").range(a, a + 999)));
      const rows = pages.flatMap((p) => p.data ?? []);
      const story = (rows ?? []).find((r) => feedSlug(r.title || "") === data.slug);
      if (!story) return null;
      const { data: row } = await sb.rpc("get_feed_article", { _url: story.url });
      const a = row as Record<string, unknown> | null;
      if (!a || typeof a["markdown"] !== "string") return null;
      return { story, article: { markdown: a["markdown"], sourceUrl: typeof a["sourceUrl"] === "string" ? a["sourceUrl"] : undefined, truncated: !!a["truncated"] } };
    } catch (e) {
      console.error("intel story lookup failed", e);
      return null;
    }
  });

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
      const { createClient } = await import("@supabase/supabase-js");
      const { feedSlug } = await import("@/lib/feed-slug");
      const url = process.env["SUPABASE_URL"] || import.meta.env["VITE_SUPABASE_URL"];
      const key = process.env["SUPABASE_PUBLISHABLE_KEY"] || import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"];
      const sb = createClient(url as string, key as string, { auth: { persistSession: false } });
      const cols = "id,url,title,description,host,source_type,published_at,fetched_at,meta";
      // Narrow by the slug's words in order, then confirm the exact slug; fall back to a full scan.
      const words = data.slug.split("-").filter((w) => w && w !== "and").slice(0, 8);
      const { data: hits } = await sb.from("feed_items").select(cols).ilike("title", "%" + words.join("%") + "%").order("published_at", { ascending: false, nullsFirst: false }).limit(50);
      let story = (hits ?? []).find((r) => feedSlug(r.title || "") === data.slug);
      for (let a = 0; !story && a < 60000; a += 1000) {
        const { data: page } = await sb.from("feed_items").select("id,title").order("id").range(a, a + 999);
        const hit = (page ?? []).find((r) => feedSlug(r.title || "") === data.slug);
        if (hit) { const { data: full } = await sb.from("feed_items").select(cols).eq("id", hit.id).maybeSingle(); story = full ?? undefined; }
        if (!page || page.length < 1000) break;
      }
      if (!story) return null;
      const { data: row } = await sb.rpc("get_feed_article", { _url: story.url });
      const a = row as Record<string, unknown> | null;
      // Keep GitHub activity; withhold news until its stored article is complete.
      if (!hasArticleBody(a)) return story.source_type === "github" ? { story, article: null } : null;
      return { story, article: { markdown: a["markdown"], sourceUrl: typeof a["sourceUrl"] === "string" ? a["sourceUrl"] : undefined, truncated: !!a["truncated"] } };
    } catch (e) {
      console.error("intel story lookup failed", e);
      return null;
    }
  });

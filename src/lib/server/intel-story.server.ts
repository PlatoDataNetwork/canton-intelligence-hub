import type { SupabaseClient } from "@supabase/supabase-js";
import { FOLDED_TITLE, SLUG_SEARCH_LIMIT, feedSlug, slugPattern, slugSearchComplete } from "@/lib/feed-slug";
import { hasArticleBody } from "@/lib/feed-publication";

// `meta` is free-form JSON from the feed row, passed through as read.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Story = { id: string; url: string; title: string | null; description: string | null; host: string | null; source_type: string; published_at: string | null; fetched_at: string | null; meta: any };
type StoryArticle = { markdown: string; sourceUrl: string | undefined; truncated: boolean };
export type IntelStoryResult = { story: Story | null; article: StoryArticle | null; missing: boolean } | null;

const NOT_FOUND: IntelStoryResult = { story: null, article: null, missing: true };

/**
 * One Intelligence story by slug with its stored article. `missing` is set only when every read worked and
 * found no public story; after a failed or cut-short read the answer is null, so the story page keeps
 * status 200 through an outage.
 */
export async function findIntelStory(sb: SupabaseClient, slug: string): Promise<IntelStoryResult> {
  const cols = "id,url,title,description,host,source_type,published_at,fetched_at,meta";
  // Narrow by all of the slug's words in order, then confirm the exact slug. That search is complete for titles
  // in plain text; only titles with folded characters are checked after it, and every row only when it was too wide.
  const { data: hits, error: searchError } = await sb.from("feed_items").select(cols).ilike("title", slugPattern(slug)).order("published_at", { ascending: false, nullsFirst: false }).limit(SLUG_SEARCH_LIMIT);
  let story = ((hits ?? []) as Story[]).find((r) => feedSlug(r.title || "") === slug);
  const complete = !searchError && !!hits && slugSearchComplete(slug, hits.length);
  let failed = false;
  for (let a = 0; !story; a += 1000) {
    // The scan stops after 60 pages; a search cut short is not a complete one.
    if (a >= 60000) { failed = true; break; }
    const rows = sb.from("feed_items").select("id,title");
    const { data: page, error: pageError } = await (complete ? rows.filter("title", "match", FOLDED_TITLE) : rows).order("id").range(a, a + 999);
    if (pageError || !page) { failed = true; break; }
    const hit = page.find((r) => feedSlug(r.title || "") === slug);
    if (hit) {
      const { data: full, error: fullError } = await sb.from("feed_items").select(cols).eq("id", hit.id).maybeSingle();
      if (fullError) failed = true;
      story = (full as Story | null) ?? undefined;
    }
    if (page.length < 1000) break;
  }
  if (!story) return failed ? null : NOT_FOUND;
  const { data: row, error: articleError } = await sb.rpc("get_feed_article", { _url: story.url });
  const a = row as Record<string, unknown> | null;
  // Keep GitHub activity; withhold news until its stored article is complete.
  if (!hasArticleBody(a)) return story.source_type === "github" ? { story, article: null, missing: false } : articleError ? null : NOT_FOUND;
  return { story, missing: false, article: { markdown: a["markdown"], sourceUrl: typeof a["sourceUrl"] === "string" ? a["sourceUrl"] : undefined, truncated: !!a["truncated"] } };
}

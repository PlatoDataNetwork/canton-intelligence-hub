/* Rewrites feed stories in our own words and stores them in feed_articles.
   Used on first read (canton-article route) and by the background rewrite job. */
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { hasArticleBody } from "@/lib/feed-publication";

const INSTRUCTIONS =
  "You are an editor at Canton Signals. Rewrite the source article as an original news report in your own words: " +
  "do not copy sentences, keep every fact, figure, name and date accurate, add nothing that is not in the source. " +
  "Use a neutral, professional tone, a short lede paragraph, then 3-6 sections with '## ' headings, and short bullet lists where useful. " +
  "Drop navigation, ads, cookie text, author bios and image captions. Do not repeat the headline. Return markdown only.";

export async function getCachedArticle(url: string) {
  const { data } = await supabaseAdmin.from("feed_articles").select("article,status").eq("url", url).maybeSingle();
  return data?.status === "ok" && hasArticleBody(data.article) ? data.article : null;
}

/* Rejects rewrites that are empty, too thin, unstructured, or copy long runs of the source verbatim. */
export function validateRewrite(markdown: string, source: string): string | null {
  if (!markdown || markdown.length < 400) return "too short";
  if (!/^## /m.test(markdown)) return "missing section headings";
  const words = (t: string) => t.toLowerCase().replace(/[^a-z0-9 ]+/g, " ").split(/\s+/).filter(Boolean);
  const src = words(source), out = words(markdown), N = 14, seen = new Set<string>();
  for (let i = 0; i + N <= src.length; i++) seen.add(src.slice(i, i + N).join(" "));
  for (let i = 0; i + N <= out.length; i++) if (seen.has(out.slice(i, i + N).join(" "))) return "copies source text verbatim";
  return null;
}

export async function rewriteAndStore(request: Request, url: string) {
  const { scrapeArticle } = await import("./article.server");
  const source = await scrapeArticle(url);
  const apiKey = (await import("@/lib/server/ai-gateway")).aiGateway()?.apiKey;
  if (!apiKey) throw Object.assign(new Error("Article rewriting is not configured."), { statusCode: 503 });
  const { createResponsesCall, LOVABLE_AI_GATEWAY, RESEARCH_MODEL } = await import("./responses");
  const { result } = createResponsesCall(
    request,
    { baseURL: (await import("@/lib/server/ai-gateway")).aiGateway()?.baseURL ?? LOVABLE_AI_GATEWAY, apiKey, model: RESEARCH_MODEL },
    [{ role: "user", content: `Source title: ${source.title}\nSource URL: ${source.sourceUrl}\n\nSource article:\n${source.markdown.slice(0, 60_000)}` }],
    INSTRUCTIONS,
  );
  const markdown = (await result.text).trim();
  const problem = validateRewrite(markdown, source.markdown);
  if (problem) throw Object.assign(new Error(`Rewrite rejected: ${problem}`), { statusCode: 502 });
  // Attribution travels with every rewrite: original URL, publisher host and author.
  const publisher = (() => { try { return new URL(source.sourceUrl || url).hostname.replace(/^www\./, ""); } catch { return ""; } })();
  const article = { ...source, sourceUrl: source.sourceUrl || url, publisher, author: source.author || publisher, markdown, truncated: false, rewritten: true };
  const { error } = await supabaseAdmin.from("feed_articles").upsert({ url, article, status: "ok", error: null });
  if (error) console.error("feed_articles save failed", error.message);
  return article;
}

const BATCH = 5;
const MAX_ATTEMPTS = 3;
type RewriteState = { lockUntil?: number; pausedReason?: string | undefined; pausedAt?: string | undefined; lastRun?: string; lastResult?: unknown };

function statusOf(e: unknown): number | undefined {
  const x = e as { statusCode?: number; status?: number; cause?: { statusCode?: number } };
  return x?.statusCode ?? x?.status ?? x?.cause?.statusCode;
}

/* Bounded, single-flight batch: rewrites up to BATCH stories that have no stored rewrite yet. */
export async function runRewriteBatch(request: Request, opts: { resume?: boolean; urls?: string[] } = {}) {
  const db = supabaseAdmin;
  const now = Date.now();
  const { data: st } = await db.from("feed_sync_state").select("value").eq("key", "rewrite").maybeSingle();
  const state = (st?.value ?? {}) as RewriteState;
  if (state.pausedReason && !opts.resume && !opts.urls) return { skipped: "paused", reason: state.pausedReason };
  if (state.lockUntil && state.lockUntil > now) return { skipped: "locked" };
  const save = (v: RewriteState) => db.from("feed_sync_state").upsert({ key: "rewrite", value: v as never, updated_at: new Date().toISOString() });
  await save({ ...state, ...(opts.urls ? {} : { pausedReason: undefined }), lockUntil: now + 5 * 60_000 });

  const done = new Set<string>();
  for (let from = 0; ; from += 1000) {
    const { data } = await db.from("feed_articles").select("url,status,attempts").range(from, from + 999);
    for (const r of data ?? []) if (r.status === "ok" || r.attempts >= MAX_ATTEMPTS) done.add(r.url);
    if (!data || data.length < 1000) break;
  }
  const { data: items } = await db.from("feed_items").select("url").order("published_at", { ascending: false, nullsFirst: false }).limit(5000);
  // GitHub activity is published without a rewrite, so it never takes a slot from news stories.
  const todo = (items ?? []).map((i) => i.url).filter((u) => u.startsWith("https://") && !u.startsWith("https://github.com/") && !done.has(u));
  // Explicit URLs (e.g. official posts) are rewritten on request even while the background job is paused.
  const batch = opts.urls ? opts.urls.filter((u) => !done.has(u)).slice(0, BATCH) : todo.slice(0, BATCH);

  let ok = 0, failed = 0, pausedReason: string | undefined;
  await Promise.all(batch.map(async (url) => {
    try { await rewriteAndStore(request, url); ok++; }
    catch (e) {
      const code = statusOf(e);
      if (code === 402 || code === 403 || code === 429) pausedReason = code === 429 ? undefined : `AI gateway ${code}: ${(e as Error).message}`;
      if (code === 402 || code === 403 || code === 429) return; // not the story's fault; retry later
      failed++;
      const { data: prev } = await db.from("feed_articles").select("attempts").eq("url", url).maybeSingle();
      await db.from("feed_articles").upsert({ url, article: {}, status: "failed", error: String((e as Error)?.message ?? e).slice(0, 500), attempts: (prev?.attempts ?? 0) + 1 });
    }
  }));
  const lastResult = { ok, failed, remaining: Math.max(0, todo.length - ok - failed) };
  await save(opts.urls ? { ...state, lockUntil: 0 } : { lockUntil: 0, lastRun: new Date().toISOString(), lastResult, ...(pausedReason ? { pausedReason, pausedAt: new Date().toISOString() } : {}) });
  return { ...lastResult, pausedReason };
}

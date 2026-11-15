/* Rewrites feed stories in our own words and stores them in feed_articles.
   Used on first read (canton-article route) and by the background rewrite job. */
import { supabaseAdmin } from "@/integrations/supabase/client.server";

const INSTRUCTIONS =
  "You are an editor at Canton Open Intelligence. Rewrite the source article as an original news story in your own words: " +
  "do not copy sentences, keep every fact, figure, name and date accurate, add nothing that is not in the source. " +
  "Use a neutral, professional tone, a short lede paragraph, then 3-6 sections with '## ' headings, and short bullet lists where useful. " +
  "Drop navigation, ads, cookie text, author bios and image captions. Do not repeat the headline. Return markdown only.";

export async function getCachedArticle(url: string) {
  const { data } = await supabaseAdmin.from("feed_articles").select("article,status").eq("url", url).maybeSingle();
  return data?.status === "ok" ? (data.article as Record<string, unknown>) : null;
}

export async function rewriteAndStore(request: Request, url: string) {
  const { scrapeArticle } = await import("./article.server");
  const source = await scrapeArticle(url);
  const apiKey = process.env["LOVABLE_API_KEY"];
  if (!apiKey) throw Object.assign(new Error("Article rewriting is not configured."), { statusCode: 503 });
  const { createResponsesCall, LOVABLE_AI_GATEWAY, RESEARCH_MODEL } = await import("./responses");
  const { result } = createResponsesCall(
    request,
    { baseURL: LOVABLE_AI_GATEWAY, apiKey, model: RESEARCH_MODEL },
    [{ role: "user", content: `Source title: ${source.title}\nSource URL: ${source.sourceUrl}\n\nSource article:\n${source.markdown.slice(0, 60_000)}` }],
    INSTRUCTIONS,
  );
  const markdown = (await result.text).trim();
  if (!markdown) throw Object.assign(new Error("The article could not be rewritten."), { statusCode: 502 });
  const article = { ...source, markdown, truncated: false, rewritten: true };
  const { error } = await supabaseAdmin.from("feed_articles").upsert({ url, article, status: "ok", error: null });
  if (error) console.error("feed_articles save failed", error.message);
  return article;
}

const BATCH = 10;
const MAX_ATTEMPTS = 3;
type RewriteState = { lockUntil?: number; pausedReason?: string | undefined; pausedAt?: string | undefined; lastRun?: string; lastResult?: unknown };

function statusOf(e: unknown): number | undefined {
  const x = e as { statusCode?: number; status?: number; cause?: { statusCode?: number } };
  return x?.statusCode ?? x?.status ?? x?.cause?.statusCode;
}

/* Bounded, single-flight batch: rewrites up to BATCH stories that have no stored rewrite yet. */
export async function runRewriteBatch(request: Request, opts: { resume?: boolean } = {}) {
  const db = supabaseAdmin;
  const now = Date.now();
  const { data: st } = await db.from("feed_sync_state").select("value").eq("key", "rewrite").maybeSingle();
  const state = (st?.value ?? {}) as RewriteState;
  if (state.pausedReason && !opts.resume) return { skipped: "paused", reason: state.pausedReason };
  if (state.lockUntil && state.lockUntil > now) return { skipped: "locked" };
  const save = (v: RewriteState) => db.from("feed_sync_state").upsert({ key: "rewrite", value: v as never, updated_at: new Date().toISOString() });
  await save({ ...state, pausedReason: undefined, lockUntil: now + 5 * 60_000 });

  const done = new Set<string>();
  for (let from = 0; ; from += 1000) {
    const { data } = await db.from("feed_articles").select("url,status,attempts").range(from, from + 999);
    for (const r of data ?? []) if (r.status === "ok" || r.attempts >= MAX_ATTEMPTS) done.add(r.url);
    if (!data || data.length < 1000) break;
  }
  const items: { url: string }[] = [];
  for (let from = 0; from < 10000; from += 1000) {
    const { data } = await db.from("feed_items").select("url").order("published_at", { ascending: false, nullsFirst: false }).order("id").range(from, from + 999);
    items.push(...(data ?? []));
    if (!data || data.length < 1000) break;
  }
  const todo = items.map((i) => i.url).filter((u) => u.startsWith("https://") && !done.has(u));
  const batch = todo.slice(0, BATCH);

  let ok = 0, failed = 0, pausedReason: string | undefined;
  await Promise.all(batch.map(async (url) => {
    try { await rewriteAndStore(request, url); ok++; }
    catch (e) {
      // A blocked original page is that story's problem, not an AI credit/permission problem.
      const code = /Article source request failed/i.test(String((e as Error)?.message)) ? 0 : statusOf(e);
      if (code === 402 || code === 403 || code === 429) pausedReason = code === 429 ? undefined : `AI gateway ${code}: ${(e as Error).message}`;
      if (code === 402 || code === 403 || code === 429) return; // not the story's fault; retry later
      failed++;
      const { data: prev } = await db.from("feed_articles").select("attempts").eq("url", url).maybeSingle();
      await db.from("feed_articles").upsert({ url, article: {}, status: "failed", error: String((e as Error)?.message ?? e).slice(0, 500), attempts: (prev?.attempts ?? 0) + 1 });
    }
  }));
  const lastResult = { ok, failed, remaining: Math.max(0, todo.length - ok - failed) };
  await save({ lockUntil: 0, lastRun: new Date().toISOString(), lastResult, ...(pausedReason ? { pausedReason, pausedAt: new Date().toISOString() } : {}) });
  return { ...lastResult, pausedReason };
}

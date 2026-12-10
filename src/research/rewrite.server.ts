/* Rewrites feed stories in our own words and stores them in feed_articles.
   Used on first read (canton-article route) and by the background rewrite job. */
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { hasArticleBody } from "@/lib/feed-publication";

const INSTRUCTIONS =
  "You are an editor at Canton Signals. Rewrite the source article as an original news report in your own words: " +
  "do not copy sentences, keep every fact, figure, name and date accurate, add nothing that is not in the source. " +
  "Use a neutral, professional tone, a short lede paragraph, then 3-6 sections with '## ' headings, and short bullet lists where useful. " +
  "Drop navigation, ads, cookie text, author bios and image captions. " +
  "Start with one line '# ' followed by a NEW headline written by you: never reuse the source headline or its wording order, keep it factual and under 110 characters. " +
  "Do not repeat the headline in the body. Return markdown only.";

const norm = (t: string) => t.toLowerCase().replace(/&[a-z#0-9]+;/g, " ").replace(/[^a-z0-9]+/g, " ").trim();
/** Our headline must differ from the publisher's: not identical, not one containing the other, and not mostly the same words in order. */
export function isOwnHeadline(headline: string, sourceTitle: string) {
  const a = norm(headline), b = norm(sourceTitle.replace(/\s+[-|–—]\s+[^-|–—]{2,40}$/, ""));
  if (!a || a.length < 10) return false;
  if (!b) return true;
  if (a === b || b.includes(a) || (b.split(" ").length >= 4 && a.includes(b))) return false;
  const bw = b.split(" "), aw = new Set(a.split(" "));
  const shared = bw.filter((w) => aw.has(w)).length;
  return shared / Math.max(bw.length, aw.size) < 0.8;
}

/* The pause flag in feed_sync_state('rewrite') stops every rewrite path,
   headline retitles included, until it is cleared or a resume is requested. */
export async function rewritePausedReason(): Promise<string | null> {
  const { data } = await supabaseAdmin.from("feed_sync_state").select("value").eq("key", "rewrite").maybeSingle();
  const reason = (data?.value as RewriteState | null)?.pausedReason;
  return typeof reason === "string" && reason ? reason : null;
}

/* Gives already-published outside stories their own headline when they still carry the publisher's. */
export async function retitleBatch(request: Request, size = 25) {
  const db = supabaseAdmin;
  const paused = await rewritePausedReason();
  if (paused) return { retitled: 0, remaining: 0, scanned: 0, skipped: "paused", reason: paused };
  type R = { id: string; url: string; title: string; description: string | null; meta: unknown };
  const todo: R[] = []; let scanned = 0;
  for (let from = 0; from < 20_000 && todo.length < size; from += 150) {
    const { data: rows } = await db.from("feed_items").select("id,url,title,description,meta").in("source_type", ["web", "news"]).is("meta->>retitled", null).order("published_at", { ascending: false, nullsFirst: false }).order("id").range(from, from + 149);
    if (!rows?.length) break;
    scanned += rows.length;
    const { data: ok } = await db.from("feed_articles").select("url").eq("status", "ok").in("url", rows.map((r) => r.url));
    const okSet = new Set((ok ?? []).map((r) => r.url));
    todo.push(...(rows as R[]).filter((r) => okSet.has(r.url)).slice(0, size - todo.length));
    if (rows.length < 150) break;
  }
  if (!todo.length) return { retitled: 0, remaining: 0, scanned };
  const gw = (await import("@/lib/server/ai-gateway")).aiGateway();
  if (!gw?.apiKey) throw Object.assign(new Error("Article rewriting is not configured."), { statusCode: 503 });
  const { createResponsesCall, LOVABLE_AI_GATEWAY, RESEARCH_MODEL } = await import("./responses");
  const list = todo.map((r, i) => `${i + 1}. Source headline: ${r.title}\n   Summary: ${String(r.description || "").slice(0, 300)}`).join("\n");
  const { result } = createResponsesCall(request, { baseURL: gw.baseURL ?? LOVABLE_AI_GATEWAY, apiKey: gw.apiKey, model: RESEARCH_MODEL },
    [{ role: "user", content: list }],
    "You are a Canton Signals editor. For each numbered item write a NEW factual news headline in your own words (under 110 characters). Never reuse the source headline, its phrasing or word order; keep names and figures accurate; add nothing new. Return only a JSON array of strings in the same order.");
  const text = (await result.text).trim();
  let heads: unknown = [];
  try { heads = JSON.parse(text.slice(text.indexOf("["), text.lastIndexOf("]") + 1)); } catch { heads = []; }
  let n = 0;
  await Promise.all(todo.map(async (r, i) => {
    const h = Array.isArray(heads) ? String(heads[i] ?? "").replace(/^#+\s*/, "").trim() : "";
    if (!isOwnHeadline(h, r.title)) return;
    const meta = { ...(r.meta as Record<string, unknown> ?? {}), source_title: r.title, retitled: true };
    await db.from("feed_items").update({ title: h, meta: meta as never }).eq("id", r.id);
    const { data: a } = await db.from("feed_articles").select("article").eq("url", r.url).maybeSingle();
    if (a?.article) await db.from("feed_articles").update({ article: { ...(a.article as Record<string, unknown>), title: h, sourceTitle: r.title } as never }).eq("url", r.url);
    n++;
  }));
  return { retitled: n, attempted: todo.length };
}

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
  const raw = (await result.text).trim();
  const head = raw.match(/^#\s+(.+)\n/);
  const headline = head?.[1]?.trim() ?? "";
  const markdown = head ? raw.slice(head[0].length).trim() : raw;
  if (!isOwnHeadline(headline, source.title)) throw Object.assign(new Error("Rewrite rejected: headline matches the source title"), { statusCode: 502 });
  const problem = validateRewrite(markdown, source.markdown);
  if (problem) throw Object.assign(new Error(`Rewrite rejected: ${problem}`), { statusCode: 502 });
  // Attribution travels with every rewrite: original URL, publisher host and author.
  const publisher = (() => { try { return new URL(source.sourceUrl || url).hostname.replace(/^www\./, ""); } catch { return ""; } })();
  const article = { ...source, title: headline, sourceTitle: source.title, sourceUrl: source.sourceUrl || url, publisher, author: source.author || publisher, markdown, truncated: false, rewritten: true };
  const { error } = await supabaseAdmin.from("feed_articles").upsert({ url, article, status: "ok", error: null });
  if (error) console.error("feed_articles save failed", error.message);
  // Lists and story pages read the item title, so it carries our headline; the publisher's stays in meta.
  const { data: item } = await supabaseAdmin.from("feed_items").select("id,title,meta").eq("url", url).in("source_type", ["web", "news"]).maybeSingle();
  if (item) await supabaseAdmin.from("feed_items").update({ title: headline, meta: { ...(item.meta as Record<string, unknown> ?? {}), source_title: item.title, retitled: true } as never }).eq("id", item.id);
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

  try {
    const done = new Set<string>();
    for (let from = 0; ; from += 1000) {
      const { data } = await db.from("feed_articles").select("url,status,attempts").range(from, from + 999);
      for (const r of data ?? []) if (r.status === "ok" || r.attempts >= MAX_ATTEMPTS) done.add(r.url);
      if (!data || data.length < 1000) break;
    }
    // Filter before limiting: GitHub's much larger event archive must not crowd
    // older web/news discoveries out of the candidate window.
    const { data: items } = await db.from("feed_items").select("url").in("source_type", ["web", "news"]).order("published_at", { ascending: false, nullsFirst: false }).limit(5000);
    const todo = (items ?? []).map((i) => i.url).filter((u) => u.startsWith("https://") && !done.has(u));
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
    let retitled = 0;
    if (!opts.urls && !pausedReason) { try { retitled = (await retitleBatch(request)).retitled; } catch (e) { console.error("Retitle failed", (e as Error).message); } }
    const lastResult = { ok, failed, retitled, remaining: Math.max(0, todo.length - ok - failed) };
    await save(opts.urls ? { ...state, lockUntil: 0 } : { lockUntil: 0, lastRun: new Date().toISOString(), lastResult, ...(pausedReason ? { pausedReason, pausedAt: new Date().toISOString() } : {}) });
    return { ...lastResult, pausedReason };
  } catch (error) {
    // A database or provider failure must not stall every later scheduled batch.
    await save({ ...state, lockUntil: 0 });
    throw error;
  }
}

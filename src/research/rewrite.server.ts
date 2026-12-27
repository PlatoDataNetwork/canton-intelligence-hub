/* Rewrites feed stories in our own words and stores them in feed_articles.
   Used on first read (canton-article route) and by the background rewrite job. */
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { hasArticleBody } from "@/lib/feed-publication";
import type { ArticleScrapeError, scrapeArticle } from "./article.server";
import { copiedPassages, numberChanges } from "./originality";
import { citedAddresses } from "./published-sources.server";
import { untilAborted, type PublishRun } from "./publish-run";
import { sourceAddress } from "./source-address";
import { GATE_MAX_AGE_MS, type Candidate, type GateStory } from "./story-gate";
import { pickWithinLimits, roomNow, storyTally, type Written } from "./story-limits.server";
import { feedItemStory, judgeSignal, type FeedItemRow } from "./story-select";
import { takeWriteTurn, writeWait } from "./write-clock.server";

/** The writer's one-word answer for a story too weak to publish. */
const DECLINE = "DECLINE";
const MAX_ATTEMPTS = 3;
/** Stored on a story the gate or the writer turned down; with MAX_ATTEMPTS it is final and never retried. */
export const HELD_PREFIX = "Rewrite rejected: held - ";
/** Counted in a run's result for a source page that is already out through another writing job. */
export const DUPLICATE = "source page already published";

const INSTRUCTIONS =
  "You are an editor at Canton Signals. Rewrite the source article as an original news report in your own words: " +
  "do not copy sentences, keep every fact, figure, name and date accurate, add nothing that is not in the source. " +
  "Originality is checked by a program: never use more than 8 consecutive words from the source. " +
  "Do not quote: put every quotation into reported speech with the speaker named. " +
  "Re-order and re-phrase lists of names, tokens and figures, keeping each one exact. " +
  "Use a neutral, professional tone, a short lede paragraph, then 3-6 sections with '## ' headings, and short bullet lists where useful. " +
  "Drop navigation, ads, cookie text, author bios and image captions. " +
  "Start with one line '# ' followed by a NEW headline written by you: never reuse the source headline or its wording order, keep it factual and under 110 characters. " +
  "Do not repeat the headline in the body. Return markdown only. " +
  "Let the source set the length: never pad, repeat or add background to make the report longer. " +
  "If the source is not a real news story about the Canton Network or a company building on it (a guide, an advertisement, a price prediction, " +
  `a listing page, or a page that mentions them only in passing), reply with exactly ${DECLINE} and nothing else.`;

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

/** Rows read per page while looking for published stories that still show the publisher's headline. */
const RETITLE_PAGE = 150;
/* Gives already-published outside stories their own headline when they still carry the publisher's.
   Once per story at most: a story whose stored article already holds our headline gets it back with no AI call,
   and a story the AI was asked about is marked whatever the answer, so it is never sent again.
   `from`/`pages` let the scheduled job look at one page per run and continue where it stopped. */
export async function retitleBatch(request: Request, size = 25, opts: { from?: number; pages?: number } = {}) {
  const db = supabaseAdmin;
  const paused = await rewritePausedReason();
  if (paused) return { retitled: 0, remaining: 0, scanned: 0, skipped: "paused", reason: paused };
  type R = { id: string; url: string; title: string; description: string | null; meta: unknown };
  type A = { title?: string; sourceTitle?: string } & Record<string, unknown>;
  const todo: (R & { article: A })[] = []; let scanned = 0, next = 0;
  const start = opts.from ?? 0, end = start + (opts.pages ?? 134) * RETITLE_PAGE;
  for (let from = start; from < end && todo.length < size; from += RETITLE_PAGE) {
    const { data: rows } = await db.from("feed_items").select("id,url,title,description,meta").in("source_type", ["web", "news"]).is("meta->>retitled", null).order("published_at", { ascending: false, nullsFirst: false }).order("id").range(from, from + RETITLE_PAGE - 1);
    if (!rows?.length) break;
    scanned += rows.length;
    next = rows.length < RETITLE_PAGE ? 0 : from + RETITLE_PAGE;
    // Only published stories: the ones with a finished article.
    const { data: ok } = await db.from("feed_articles").select("url,article").eq("status", "ok").in("url", rows.map((r) => r.url));
    const articles = new Map((ok ?? []).map((r) => [r.url, (r.article ?? {}) as A]));
    todo.push(...(rows as R[]).flatMap((r) => (articles.has(r.url) ? [{ ...r, article: articles.get(r.url)! }] : [])).slice(0, size - todo.length));
    if (rows.length < RETITLE_PAGE) break;
  }
  if (!todo.length) return { retitled: 0, restored: 0, remaining: 0, scanned, next };
  const mark = (r: R, title: string, sourceTitle: string, retitled: boolean) =>
    db.from("feed_items").update({ title, meta: { ...(r.meta as Record<string, unknown> ?? {}), source_title: sourceTitle, retitled } as never }).eq("id", r.id);

  // 1. Our headline was already written for this story (a rescan overwrote the listing): put it back, no AI call.
  const stored = todo.filter((r) => r.article.sourceTitle && r.article.title && isOwnHeadline(r.article.title, r.article.sourceTitle));
  await Promise.all(stored.map((r) => mark(r, r.article.title!, r.article.sourceTitle!, true)));
  // 2. Stories that never had a headline of ours: one AI call for all of them, once.
  const fresh = todo.filter((r) => !stored.includes(r));
  if (!fresh.length) return { retitled: 0, restored: stored.length, attempted: 0, scanned, next };
  const gw = (await import("@/lib/server/ai-gateway")).aiGateway();
  if (!gw?.apiKey) throw Object.assign(new Error("Article rewriting is not configured."), { statusCode: 503 });
  // `next: start`: the page that had to wait is the one the next run looks at.
  if (!await takeWriteTurn(db, "feed_sync_state", "retitle")) return { retitled: 0, restored: stored.length, attempted: 0, scanned, next: start, skipped: "interval" };
  const { createResponsesCall, RESEARCH_MODEL } = await import("./responses");
  const list = fresh.map((r, i) => `${i + 1}. Source headline: ${r.title}\n   Summary: ${String(r.description || "").slice(0, 300)}`).join("\n");
  const { result } = createResponsesCall(request, { ...gw, model: RESEARCH_MODEL },
    [{ role: "user", content: list }],
    "You are a Canton Signals editor. For each numbered item write a NEW factual news headline in your own words (under 110 characters). Never reuse the source headline, its phrasing or word order; keep names and figures accurate; add nothing new. Return only a JSON array of strings in the same order.");
  const text = (await untilAborted(result.text, request.signal)).trim();
  let heads: unknown = [];
  try { heads = JSON.parse(text.slice(text.indexOf("["), text.lastIndexOf("]") + 1)); } catch { heads = []; }
  let n = 0;
  await Promise.all(fresh.map(async (r, i) => {
    const h = Array.isArray(heads) ? String(heads[i] ?? "").replace(/^#+\s*/, "").trim() : "";
    // An unusable answer still marks the story (`retitled: false`), so it is not paid for again.
    if (!isOwnHeadline(h, r.title)) { await mark(r, r.title, r.title, false); return; }
    await mark(r, h, r.title, true);
    await db.from("feed_articles").update({ article: { ...r.article, title: h, sourceTitle: r.title } as never }).eq("url", r.url);
    n++;
  }));
  return { retitled: n, restored: stored.length, attempted: fresh.length, scanned, next };
}

export async function getCachedArticle(url: string) {
  const { data } = await supabaseAdmin.from("feed_articles").select("article,status").eq("url", url).maybeSingle();
  return data?.status === "ok" && hasArticleBody(data.article) ? data.article : null;
}

const COPIED = "copies source text verbatim";
/* Rejects rewrites that are empty, too thin, unstructured, or copy long runs of the source verbatim.
   The copy check is `copiedPassages` (originality.ts): the same matching names the passages for the one correction. */
export function validateRewrite(markdown: string, source: string): string | null {
  if (!markdown || markdown.length < 400) return "too short";
  if (!/^## /m.test(markdown)) return "missing section headings";
  return copiedPassages(markdown, source).length ? COPIED : null;
}

/** A correction is not started with less than this left before the request's own deadline. Measured with the real
    AI on a short cantonnews story: 7.4 seconds for the corrected text, so a start with less is a paid call that cannot finish. */
export const CORRECTION_MIN_MS = 8_000;
const CORRECTION =
  "You are an editor at Canton Signals. The article below is ours, but the listed passages repeat the publisher's wording. " +
  "Reword only those passages in your own words, so that no more than 8 consecutive words of a listed passage stay together: " +
  "change the sentence structure and the word choice, put any quotation into reported speech with the speaker named, " +
  "and re-order lists of names, tokens and figures while keeping each one exact. " +
  "Leave the rest of the article as it is. Every fact, name, figure, date and heading and the meaning stay unchanged: " +
  "write every number exactly as it stands, add nothing and leave nothing out. " +
  "Return the full corrected article as markdown only, starting with its '# ' headline line.";

type Report = { headline: string; markdown: string };
function reportOf(raw: string): Report {
  const head = raw.match(/^#\s+(.+)\n/);
  return { headline: head?.[1]?.trim() ?? "", markdown: head ? raw.slice(head[0].length).trim() : raw };
}
/** `rejected`: the AI answered and our checks refused the text, so the AI itself is working. */
const rejected = (problem: string) => Object.assign(new Error(`Rewrite rejected: ${problem}`), { statusCode: 502, rejected: true });
/** The publishing step may have closed the run meanwhile: then nothing about a story is saved any more. */
const isClosed = (run?: PublishRun) => !!run && !run.enter(false);
const closedError = () => Object.assign(new Error("Rewrite stopped: the run was closed"), { statusCode: 504 });

type SourcePage = Awaited<ReturnType<typeof scrapeArticle>>;
/** Reads one source page inside its own time limit, whatever the read itself does with the signal. */
async function readPage(url: string, ms: number): Promise<SourcePage> {
  const { scrapeArticle } = await import("./article.server");
  const limit = AbortSignal.timeout(ms);
  try {
    return await untilAborted(scrapeArticle(url, limit), limit);
  } catch (e) {
    if (limit.aborted && (e as Error)?.name !== "ArticleScrapeError") throw new Error("The publisher did not answer in time.");
    throw e;
  }
}

/** Publisher answers that will not change: the story is given up after the first try. */
const PERMANENT_STATUS = new Set([401, 402, 403, 404, 410, 451]);
function isPermanentReadFailure(e: unknown) {
  const x = e as Partial<ArticleScrapeError> | null;
  if (x?.name !== "ArticleScrapeError") return false;
  return x.publisherStatus === undefined ? x.status === 422 : PERMANENT_STATUS.has(x.publisherStatus);
}

/** Stores a refusal as final (no page read, no AI call ever again) and reports it to the batch. */
async function hold(url: string, reason: string, run?: PublishRun): Promise<never> {
  if (isClosed(run)) throw closedError();
  const { error } = await supabaseAdmin.from("feed_articles").upsert({ url, article: {}, status: "failed", error: HELD_PREFIX + reason, attempts: MAX_ATTEMPTS });
  if (error) throw new Error(`Article save failed: ${error.message}`);
  throw Object.assign(new Error(HELD_PREFIX + reason), { held: reason });
}

/* `deadline` (epoch ms) is when `request.signal` ends the wait; the caller that set that limit passes it in. A caller
   without one has no time limit of its own and behaves as before. A rewrite whose only fault is copied passages gets
   ONE correction, as part of the same article: no new write turn, no new place in the story limits.
   `source` is a page the caller has already read and put through the gate; without it both happen here. */
export async function rewriteAndStore(request: Request, url: string, story: GateStory, run?: PublishRun, opts: { source?: SourcePage; deadline?: number; onCorrected?: () => void } = {}) {
  let source = opts.source;
  if (!source) {
    source = await (await import("./article.server")).scrapeArticle(url);
    // The gate again, now with the full source text, before anything is spent on the AI.
    const verdict = judgeSignal(story, source.markdown);
    if (!verdict.ok) await hold(url, verdict.reason, run);
  }
  const apiKey = (await import("@/lib/server/ai-gateway")).aiGateway()?.apiKey;
  if (!apiKey) throw Object.assign(new Error("Article rewriting is not configured."), { statusCode: 503 });
  const { createResponsesCall, RESEARCH_MODEL } = await import("./responses");
  const { result } = createResponsesCall(
    request,
    { apiKey, model: RESEARCH_MODEL },
    [{ role: "user", content: `Source title: ${source.title}\nSource URL: ${source.sourceUrl}\n\nSource article:\n${source.markdown.slice(0, 60_000)}` }],
    INSTRUCTIONS,
  );
  // Our own deadline ends the wait, so the run can still save its result before the host stops it.
  const raw = (await untilAborted(result.text, request.signal)).trim();
  // The writer may decline a weak story; that is final too.
  if (/^\W*DECLINE\W*$/i.test(raw.slice(0, 40))) await hold(url, "declined by the writer", run);
  let report = reportOf(raw), corrected = false;
  const page = source;
  /** Every check a rewrite must pass, the first version and a corrected one alike. */
  const problemOf = (r: Report) => (isOwnHeadline(r.headline, page.title) ? validateRewrite(r.markdown, page.markdown) : "headline matches the source title");
  let problem = problemOf(report);
  // Copied passages as the only fault (headline and structure are fine), and time for it: one correction, never a second.
  if (problem === COPIED && (opts.deadline === undefined || opts.deadline - Date.now() >= CORRECTION_MIN_MS) && !request.signal.aborted) {
    const first = `# ${report.headline}\n\n${report.markdown}`;
    const passages = copiedPassages(report.markdown, source.markdown);
    run?.wrote();
    let answer: string;
    try {
      const again = createResponsesCall(request, { apiKey, model: RESEARCH_MODEL },
        [{ role: "user", content: `Passages to reword:\n${passages.map((p, i) => `${i + 1}. """${p}"""`).join("\n")}\n\nOur article:\n${first}` }], CORRECTION);
      answer = (await untilAborted(again.result.text, request.signal)).trim();
    } catch (e) {
      const code = statusOf(e);
      if (code === 402 || code === 403 || code === 429) throw e; // the AI account, not the story
      throw rejected(COPIED); // no answer in time: rejected as it stood
    }
    report = reportOf(answer);
    problem = problemOf(report);
    // The facts must survive the rewording: no figure of the first version lost, none new.
    const figures = numberChanges(first, `# ${report.headline}\n\n${report.markdown}`);
    if (!problem && (figures.missing.length || figures.added.length)) problem = "correction changed the figures";
    corrected = !problem;
  }
  if (problem) throw rejected(problem);
  const { headline, markdown } = report;
  // Attribution travels with every rewrite: original URL, publisher host and author.
  const publisher = (() => { try { return new URL(source.sourceUrl || url).hostname.replace(/^www\./, ""); } catch { return ""; } })();
  const article = { ...source, title: headline, sourceTitle: source.title, sourceUrl: source.sourceUrl || url, publisher, author: source.author || publisher, markdown, truncated: false, rewritten: true };
  // The publishing step may have closed this run meanwhile: then nothing is saved.
  if (run && !run.enter()) throw closedError();
  const { error } = await supabaseAdmin.from("feed_articles").upsert({ url, article, status: "ok", error: null });
  if (error) throw Object.assign(new Error(`Article save failed: ${error.message}`), { statusCode: 502 });
  // Lists and story pages read the item title, so it carries our headline; the publisher's stays in meta.
  const { data: item } = await supabaseAdmin.from("feed_items").select("id,title,meta").eq("url", url).in("source_type", ["web", "news"]).maybeSingle();
  if (item) await supabaseAdmin.from("feed_items").update({ title: headline, meta: { ...(item.meta as Record<string, unknown> ?? {}), source_title: item.title, retitled: true } as never }).eq("id", item.id);
  if (corrected) opts.onCorrected?.();
  return article;
}

/** Stories per run, one after the other; the second starts only when the first left most of the run's time. */
const BATCH = 2;
/** The host stops background work about 30 seconds after the scheduler's call is answered. A run that is still
    waiting for the AI then is cut off before it saves anything, so every run ends itself well inside that. */
export const REWRITE_BUDGET_MS = 24_000;
/** Addresses per lookup, so the request line stays short. */
const LOOKUP_CHUNK = 40;
/** Kept back for saving the story's result and the run's state. */
const SAVE_MS = 2_500;
/** Pages read per run at most, readable or not. */
export const MAX_PAGE_READS = 4;
/** One page read gets at most this long. */
export const READ_MS = 5_000;
/** Shorter than this a page read is not worth starting. */
const MIN_READ_MS = 1_000;
/** Kept free for one AI rewrite after another page read, SAVE_MS included. */
export const WRITE_RESERVE_MS = 9_000;
/** Drafted stories per run at most, published or not. */
const MAX_DRAFTS = 2;
/** After a draft that was declined or rejected, another story is tried only with at least this much of the run left. */
export const SECOND_DRAFT_MS = 11_000;
/** A run that dies anyway must not block the next ones for long. */
const REWRITE_LOCK_MS = 2 * 60_000;
type RewriteState = { written?: Written[]; retitleFrom?: number; lockUntil?: number; pausedReason?: string | undefined; pausedAt?: string | undefined; lastRun?: string; lastResult?: unknown };

function statusOf(e: unknown): number | undefined {
  const x = e as { statusCode?: number; status?: number; cause?: { statusCode?: number } };
  return x?.statusCode ?? x?.status ?? x?.cause?.statusCode;
}

/* Bounded, single-flight batch: rewrites up to BATCH stories that pass the gate and have no stored rewrite yet,
   within the limits shared with the other writing jobs. Stories are written one at a time and each result is saved
   as soon as it exists; the run stops itself inside the host's time limit and always writes its state.
   A page is read and judged before anything is taken for it: the story's place, the half-hour write turn and the
   run's writing job are used only once a readable, accepted page goes to the AI. An unreadable or refused page
   costs a read and the run moves on to the next best story.
   In the result `failed` counts every failed story and `unreadable` those of them whose page could not be read. */
/* `limit`, `retitle: false` and `run` are for the quarter-hour publishing step: one story, no headline repair, and a
   run it can close. Without them the job behaves as before. */
export async function runRewriteBatch(request: Request, opts: { resume?: boolean; urls?: string[]; budgetMs?: number; limit?: number; retitle?: boolean; run?: PublishRun } = {}) {
  const db = supabaseAdmin;
  const now = Date.now(), budget = opts.budgetMs ?? REWRITE_BUDGET_MS, batch = Math.max(1, Math.min(BATCH, opts.limit ?? BATCH));
  const writtenStories: { url: string; title: string }[] = [];
  const left = () => budget - (Date.now() - now);
  const { data: st } = await db.from("feed_sync_state").select("value").eq("key", "rewrite").maybeSingle();
  const state = (st?.value ?? {}) as RewriteState;
  if (state.pausedReason && !opts.resume && !opts.urls) return { skipped: "paused", reason: state.pausedReason };
  if (state.lockUntil && state.lockUntil > now) return { skipped: "locked" };
  const nextAfter = await writeWait(db, "feed_sync_state", "rewrite", now);
  if (nextAfter) return { skipped: "interval", nextAfter };
  const save = (v: RewriteState) => db.from("feed_sync_state").upsert({ key: "rewrite", value: v as never, updated_at: new Date().toISOString() });
  const locked: RewriteState = { ...state, ...(opts.urls ? {} : { pausedReason: undefined }), lockUntil: now + REWRITE_LOCK_MS };
  // The 24-hour list of written stories lives in this state row, so the limits hold between runs.
  const tally = storyTally(db, "rewrite", state.written, (written) => save({ ...locked, written }));
  await save({ ...locked, written: tally.list() });

  let ok = 0, corrected = 0, failed = 0, unreadable = 0, held = 0, retitled = 0, restored = 0, eligible = 0, retitleFrom = state.retitleFrom ?? 0, pausedReason: string | undefined, crashed = true;
  const heldByReason: Record<string, number> = {};
  const countHeld = (reason: string) => { held++; heldByReason[reason] = (heldByReason[reason] ?? 0) + 1; };
  /** Saved at once, so a story that keeps failing (or keeps running out of time) stops after MAX_ATTEMPTS. */
  const storeFailure = async (url: string, e: unknown, final = false) => {
    failed++;
    const attempts = final ? MAX_ATTEMPTS : ((await db.from("feed_articles").select("attempts").eq("url", url).maybeSingle()).data?.attempts ?? 0) + 1;
    await db.from("feed_articles").upsert({ url, article: {}, status: "failed", error: String((e as Error)?.message ?? e).slice(0, 500), attempts });
  };
  try {
    // Only outside stories young enough to be news are read (the gate refuses older and undated ones anyway),
    // never the whole archive. GitHub activity and our own briefings are filtered out in the database.
    const COLUMNS = "url,host,title,description,project_ids,published_at";
    const items: FeedItemRow[] = [];
    if (opts.urls) {
      for (let i = 0; i < opts.urls.length; i += LOOKUP_CHUNK) {
        const { data, error } = await db.from("feed_items").select(COLUMNS).in("source_type", ["web", "news"]).in("url", opts.urls.slice(i, i + LOOKUP_CHUNK));
        if (error) throw error;
        items.push(...((data ?? []) as FeedItemRow[]));
      }
    } else {
      const since = new Date(now - GATE_MAX_AGE_MS).toISOString();
      for (let from = 0; ; from += 1000) {
        const { data, error } = await db.from("feed_items").select(COLUMNS).in("source_type", ["web", "news"]).gte("published_at", since)
          .order("published_at", { ascending: false, nullsFirst: false }).order("id").range(from, from + 999);
        if (error) throw error;
        items.push(...((data ?? []) as FeedItemRow[]));
        if (!data || data.length < 1000) break;
      }
    }
    // The gate, in plain code, before any page is read or AI call is made. Explicit URLs pass the same gate.
    const stories = new Map<string, GateStory>(), judged: Candidate[] = [];
    for (const row of items) {
      if (!row.url.startsWith("https://") || stories.has(row.url)) continue;
      const story = feedItemStory(row), verdict = judgeSignal(story, undefined, now);
      stories.set(row.url, story);
      if (verdict.ok) judged.push({ url: row.url, host: story.host, title: story.title, score: verdict.score, publishedAt: story.publishedAt ?? "" });
      else heldByReason[verdict.reason] = (heldByReason[verdict.reason] ?? 0) + 1;
    }
    // Finished and given-up stories are looked up for the passing stories only, instead of listing every stored article.
    const done = new Set<string>();
    for (let i = 0; i < judged.length; i += LOOKUP_CHUNK) {
      const { data, error } = await db.from("feed_articles").select("url,status,attempts").in("url", judged.slice(i, i + LOOKUP_CHUNK).map((c) => c.url));
      if (error) throw error; // without it a finished story could be written again
      for (const r of data ?? []) if (r.status === "ok" || r.attempts >= MAX_ATTEMPTS) done.add(r.url);
    }
    const open = judged.filter((c) => !done.has(c.url));
    // Explicit URLs (e.g. official posts) are rewritten on request even while the background job is paused. They
    // count towards the limits but are not held back by them.
    let today = await tally.today();
    // The same source page is never published twice: a page another writing job took in the last 24 hours, or one a
    // published intel article or briefing already cites, is left out here, in plain code. Titles alone do not show it.
    const taken = new Set(today.map((w) => sourceAddress(w.url)));
    if (open.length) for (const address of await citedAddresses(db, new Date(now - GATE_MAX_AGE_MS).toISOString())) taken.add(address);
    const passing = open.filter((c) => !taken.has(sourceAddress(c.url)));
    if (passing.length < open.length) heldByReason[DUPLICATE] = open.length - passing.length;
    eligible = passing.length;

    // One story at a time, always the best one not tried in this run. A story that failed holds no place, so it
    // does not keep a similar one from another publisher out.
    const tried = new Set<string>();
    let reads = 0, drafts = 0, retrying = false;
    while (ok < batch && drafts < MAX_DRAFTS && reads < MAX_PAGE_READS && !isClosed(opts.run)) {
      if (reads > 0) {
        // After a published story the next one starts only when that one left most of the run's time.
        if (!retrying ? left() < budget * 0.65 : left() < (drafts ? SECOND_DRAFT_MS : WRITE_RESERVE_MS + MIN_READ_MS)) break;
        today = await tally.today();
      }
      const untried = passing.filter((c) => !tried.has(c.url));
      const [next] = opts.urls ? untried : pickWithinLimits(untried, today, Math.min(1, roomNow(today)));
      if (!next || left() <= 0) break;
      const { url, host, title } = next, story = stories.get(url)!;
      tried.add(url);

      // 1. The page, inside its own limit. Nothing is taken for the story yet. A publisher's status says nothing
      //    about the AI account, so it can never pause the writer.
      const readMs = Math.floor(Math.min(READ_MS, left(), Math.max(250, left() - (retrying ? WRITE_RESERVE_MS : SAVE_MS))));
      reads++; retrying = true;
      let source: SourcePage;
      try { source = await readPage(url, Math.max(0, readMs)); }
      catch (e) {
        if (isClosed(opts.run)) break;
        unreadable++;
        await storeFailure(url, e, isPermanentReadFailure(e));
        continue;
      }
      if (isClosed(opts.run)) break;
      // The gate again, now with the full source text.
      const verdict = judgeSignal(story, source.markdown);
      if (!verdict.ok) {
        try { await hold(url, verdict.reason, opts.run); }
        catch (e) {
          if ((e as { held?: string }).held) countHeld(verdict.reason);
          else if (!isClosed(opts.run)) await storeFailure(url, e);
        }
        continue;
      }

      // 2. The AI: only now the story's place, the write turn (once per run) and the run's writing job.
      if (!await tally.reserve({ url, host, title }, { ignoreLimits: !!opts.urls })) continue;
      if (isClosed(opts.run) || (!drafts && !await takeWriteTurn(db, "feed_sync_state", "rewrite", now))) { tally.release(url); break; }
      drafts++;
      opts.run?.wrote();
      // The story's own time limit; the same moment is handed over as its deadline, so a correction knows what is left.
      const ms = Math.max(250, left() - SAVE_MS), limit = AbortSignal.timeout(ms);
      try {
        const written = await rewriteAndStore(new Request(request.url, { signal: limit }), url, story, opts.run, { source, deadline: Date.now() + ms, onCorrected: () => { corrected++; } });
        ok++; writtenStories.push({ url, title: written.title });
        await tally.confirm({ url, host, title }); // saved now: it counts even if the run ends here
        retrying = false;
      } catch (e) {
        tally.release(url);
        if (isClosed(opts.run)) break;
        const reason = (e as { held?: string })?.held;
        if (reason) { countHeld(reason); continue; } // already stored as final
        const code = statusOf(e);
        // The AI account, not the story: retry later. Only a refused account pauses the writer.
        if (code === 402 || code === 403 || code === 429) { if (code !== 429) pausedReason = `AI gateway ${code}: ${(e as Error).message}`; break; }
        await storeFailure(url, e);
        // Another story only after a text our checks refused, never after an AI call that failed or ran out of time.
        if (!(e as { rejected?: boolean })?.rejected || limit.aborted) break;
      }
    }
    // Headline repair looks at one page of stories per run and continues from there on the next one. It runs
    // only in a run that wrote nothing, so its one AI call always has the whole time limit.
    if (!opts.urls && opts.retitle !== false && !pausedReason && drafts === 0 && !isClosed(opts.run) && left() > budget / 2) {
      try { const r = await retitleBatch(new Request(request.url, { signal: AbortSignal.timeout(Math.max(250, left() - SAVE_MS)) }), 25, { from: retitleFrom, pages: 1 }); retitled = r.retitled; restored = r.restored ?? 0; retitleFrom = r.next ?? 0; }
      catch (e) { console.error("Retitle failed", (e as Error).message); }
    }
    crashed = false;
    return { ok, corrected, failed, unreadable, retitled, restored, remaining: Math.max(0, eligible - ok - failed - held), heldByReason, pausedReason, stories: writtenStories };
  } finally {
    // Always written, whatever happened above: the lock is released and the run is on record.
    const lastResult = { ok, corrected, failed, unreadable, retitled, restored, remaining: Math.max(0, eligible - ok - failed - held), heldByReason, ...(crashed ? { error: "run ended early" } : {}) };
    await save(opts.urls ? { ...state, written: tally.list(), lockUntil: 0 } : { lockUntil: 0, written: tally.list(), retitleFrom, lastRun: new Date().toISOString(), lastResult, ...(pausedReason ? { pausedReason, pausedAt: new Date().toISOString() } : {}) });
  }
}

/* Signals V2 engine: source registry seeding, endpoint discovery/verification, collection and the AI
   intelligence pass. Every job is bounded so it fits the scheduler's few-second window. */
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { feedSlug } from "@/lib/feed-slug";
import { hashId } from "@/research/feed-sync.server";
import FEED_SOURCES from "@/research/feed-sources.json";
import { CANTON_RX, CATEGORIES, CRYPTO_SOURCE, FULL_COVERAGE, articlePublishedAt, canonicalUrl, deskOf, feedCandidates, hostOf, isGithub, keepsItem, needsReview, parseFeed, parseSitemap, verificationOf } from "./intel";
export { FULL_COVERAGE };
import { deliverMissingArticles } from "./feed-delivery.server";
import type { Candidate, GateStory } from "@/research/story-gate";
import { pickWithinLimits, roomNow, storyTally } from "@/research/story-limits.server";
import { untilAborted, type PublishRun } from "@/research/publish-run";
import { rewrittenAddresses } from "@/research/published-sources.server";
import { sourceAddress } from "@/research/source-address";
import { GATE_MAX_AGE_MS } from "@/research/story-gate";
import { judgeSignal } from "@/research/story-select";
import { takeWriteTurn, writeWait } from "@/research/write-clock.server";
import { companiesNamedIn } from "@/site/story-gate-site";
import { MAX_BODY_LINKS, limitBodyLinks, readOriginal, type OriginalArticle, type SourceLink } from "./source-links";

const db = supabaseAdmin as any;
const UA = { "User-Agent": "Mozilla/5.0 (compatible; CantonSignals/2.0; +https://canton.w3ai.io)" };
const INTERVAL: Record<string, number> = { P0: 15, P1: 30, P2: 60, P3: 240 };
export const BRIEFING_MAX_WORDS = 800;

const OFFICIAL = [
  { id: "canton-network", name: "Canton Network", website: "https://www.canton.network", priority: "P0", category: "official" },
  { id: "cantonnews", name: "CantonNews.org", website: "https://cantonnews.org", priority: "P0", category: "official" },
  { id: "canton-foundation", name: "Canton Foundation", website: "https://canton.foundation", priority: "P0", category: "official" },
  { id: "global-synchronizer-foundation", name: "Global Synchronizer Foundation", website: "https://sync.global", priority: "P0", category: "governance" },
  { id: "digital-asset", name: "Digital Asset", website: "https://www.digitalasset.com", priority: "P0", category: "official" },
  { id: "ledger-insights", name: "Ledger Insights", website: "https://www.ledgerinsights.com", priority: "P2", category: "publication" },
  { id: "coindesk", name: "CoinDesk", website: "https://www.coindesk.com", priority: "P2", category: "publication" },
  { id: "the-block", name: "The Block", website: "https://www.theblock.co", priority: "P2", category: "publication" },
  { id: "finextra", name: "Finextra", website: "https://www.finextra.com", priority: "P2", category: "publication" },
];
/** Known feed addresses to test first (still only marked verified after a successful parse). */
const HINTS: Record<string, string[]> = {
  "canton-network": ["https://www.canton.network/blog/rss.xml", "https://www.canton.network/news/rss.xml"],
  cantonnews: ["https://cantonnews.org/feed"],
  coindesk: ["https://www.coindesk.com/arc/outboundfeeds/rss/"],
  "the-block": ["https://www.theblock.co/rss.xml"],
  "ledger-insights": ["https://www.ledgerinsights.com/feed/"],
  finextra: ["https://www.finextra.com/rss/headlines.aspx"],
};

async function get(url: string, ms: number) {
  const r = await fetch(url, { headers: UA, redirect: "follow", signal: AbortSignal.timeout(ms) });
  return { status: r.status, ok: r.ok, text: r.ok ? (await r.text()).slice(0, 600_000) : "" };
}

export async function seedSources() {
  const { count } = await db.from("intel_sources").select("id", { count: "exact", head: true });
  if ((count ?? 0) > 0) return 0;
  const reg = ((FEED_SOURCES as { projects: { id: string; name: string; website: string }[] }).projects)
    .filter((p) => p.website && !isGithub(p.website) && !OFFICIAL.some((o) => hostOf(o.website) === hostOf(p.website)))
    .map((p) => ({ id: p.id, name: p.name, website: p.website, priority: "P1", category: "registry" }));
  const rows = [...OFFICIAL, ...reg];
  for (let i = 0; i < rows.length; i += 500) await db.from("intel_sources").upsert(rows.slice(i, i + 500), { onConflict: "id", ignoreDuplicates: true });
  return rows.length;
}

/** Tests up to `batch` untested sources for a working RSS/Atom/JSON feed. */
export async function discover(batch = 8) {
  const seeded = await seedSources();
  const { data: srcs } = await db.from("intel_sources").select("id,website,priority").eq("status", "pending").order("priority").limit(batch);
  const results = await Promise.all((srcs ?? []).map(async (s: { id: string; website: string; priority: string }) => {
    let cands = HINTS[s.id] ?? [];
    let err: string | null = null;
    try { const home = await get(s.website, 1800); cands = [...cands, ...feedCandidates(home.text, s.website)]; if (!home.ok) err = `Homepage HTTP ${home.status}`; }
    catch (e) { err = `Homepage unreachable: ${(e as Error).name}`; cands = [...cands, ...feedCandidates("", s.website)]; }
    const tested = await Promise.all([...new Set(cands)].slice(0, 8).map(async (u) => {
      try { const r = await get(u, 1800); const p = parseFeed(r.text, u); return { u, status: r.status, kind: p.kind, n: p.items.length }; }
      catch { return { u, status: 0, kind: null, n: 0 }; }
    }));
    const good = tested.filter((t) => t.kind && t.n > 0);
    const now = new Date().toISOString();
    if (good.length) {
      await db.from("intel_endpoints").upsert(good.slice(0, 3).map((g) => ({ id: hashId("ep:" + g.u), source_id: s.id, kind: g.kind, url: g.u, verified: true, verified_at: now, last_status: g.status, item_count: g.n, interval_minutes: INTERVAL[s.priority] ?? 60, next_check_at: now })), { onConflict: "url", ignoreDuplicates: true });
    }
    await db.from("intel_sources").update({ status: good.length ? "active" : "no-feed", discovered_at: now, last_error: good.length ? null : (err ?? "No working RSS, Atom or JSON feed found") }).eq("id", s.id);
    return good.length;
  }));
  return { seeded, tested: results.length, withFeed: results.filter(Boolean).length };
}

/** Rows kept per read of the general crypto feed: all of it. Every other source keeps its first 30. */
const CRYPTO_ROWS = 200;
/** Pulls due verified endpoints and stores new items with full provenance. */
export async function collect(batch = 15) {
  const now = new Date();
  const { data: eps } = await db.from("intel_endpoints").select("id,source_id,url,kind,interval_minutes,intel_sources(priority,category)").eq("enabled", true).eq("verified", true).lte("next_check_at", now.toISOString()).order("next_check_at").limit(batch);
  let added = 0;
  await Promise.all((eps ?? []).map(async (e: any) => {
    const next = new Date(now.getTime() + e.interval_minutes * 60_000).toISOString();
    try {
      const r = await get(e.url, 2500);
      const parsed = e.kind === "sitemap" ? parseSitemap(r.text, e.url) : parseFeed(r.text, e.url).items;
      const items = parsed.filter((i) => !isGithub(i.url) && keepsItem({ ...e.intel_sources, id: e.source_id }, i));
      const cutoff = now.getTime() - 14 * 86400_000;
      const rows = items.filter((i) => !i.published_at || Date.parse(i.published_at) > cutoff).slice(0, e.source_id === CRYPTO_SOURCE ? CRYPTO_ROWS : 30).map((i) => {
        const canon = canonicalUrl(i.url);
        return { id: hashId("it:" + canon), source_id: e.source_id, endpoint_id: e.id, url: i.url, canonical_url: canon, title: i.title, summary: i.summary, published_at: i.published_at, content_hash: hashId(i.title + "|" + i.summary), collection_method: e.kind };
      });
      if (rows.length) { const { data } = await db.from("intel_items").upsert(rows, { onConflict: "id", ignoreDuplicates: true }).select("id"); added += data?.length ?? 0; }
      await db.from("intel_endpoints").update({ next_check_at: next, last_status: r.status, last_error: r.ok ? null : `HTTP ${r.status}`, ...(r.ok ? { last_success_at: now.toISOString() } : {}) }).eq("id", e.id);
      if (r.ok) await db.from("intel_sources").update({ last_collected_at: now.toISOString() }).eq("id", e.source_id);
    } catch (err) {
      await db.from("intel_endpoints").update({ next_check_at: next, last_status: 0, last_error: String((err as Error).name) }).eq("id", e.id);
    }
  }));
  return { endpoints: eps?.length ?? 0, added };
}

const SCOPE = `You are the Canton Signals intelligence desk. For each numbered source item decide if it is about the Canton Network, its institutions, Canton governance, Daml/Canton developers, tokenization/settlement on institutional blockchain infrastructure, or related regulation. An item that mentions Canton or a Registry company only in passing, or is a guide, advertisement or price prediction, is not relevant; decline it.`;
/** What every article of ours obeys, whichever desk writes it, and the answer's format. */
export const WRITING_RULES = `Never give trading advice or price predictions. Prefer a short complete report to a padded one. Use only facts in the item; never invent names, figures, dates or quotes; write as a genuine news article in direct, factual reporting voice; never use "according to" or any in-line attribution phrase (sources are credited in a separate attribution section) and never name "Crypto Compass" or any other outlet in the text. Distinguish announcements, proposals, pilots, tests and production.
Return JSON only: {"items":[{"n":number,"relevant":boolean,"category":one of ${JSON.stringify(CATEGORIES)},"impact":"High"|"Medium"|"Low","entities":[string],"headline":string (max 14 words, original wording),"summary":string (2 sentences),"body":string}]}
"body" is a news article of up to ${BRIEFING_MAX_WORDS} words, written from the perspective of a journalist: a faithful reinterpretation and rewrite of the original identified article in your own words, as plain Markdown paragraphs (no bold section labels). Let the source set the length: cover its reported facts, figures, names and context in depth when it has them, write a shorter article when it has fewer, and never pad or repeat content. Report only facts stated in the item; do not embellish, speculate, add context, opinions, predictions or anything not in the source, and take no liberties with the truth. Do not add a sources or links section; attribution is shown separately. You may include up to ${MAX_BODY_LINKS} inline Markdown links [descriptive words](url) inside the body, using ONLY URLs from the item's "Cited links" list (links the original article itself references); never link to the publisher or to any other URL. For irrelevant items return only n and relevant:false.`;
const INSTRUCTIONS = `${SCOPE} ${WRITING_RULES}`;

export function capWords(text: string, max: number): string {
  const words = text.trim().split(/\s+/);
  if (words.length <= max) return text.trim();
  const cut = words.slice(0, max).join(" ");
  const end = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf(".\n"), cut.endsWith(".") ? cut.length - 1 : -1);
  return end > 0 ? cut.slice(0, end + 1) : cut.replace(/[,;:\s]*$/, "") + ".";
}

export type AiOut = { n: number; relevant: boolean; category?: string; impact?: string; entities?: string[]; headline?: string; summary?: string; body?: string };
export const statusOf = (e: unknown) => { const x = e as { statusCode?: number; status?: number; cause?: { statusCode?: number } }; return x?.statusCode ?? x?.status ?? x?.cause?.statusCode; };
/** Newest queued items judged per run; the gate costs nothing, so off-topic items leave the queue quickly. */
const GATE_QUEUE = 60;
/** Rank of a FULL_COVERAGE post the gate would have turned down: level with ordinary company news. */
const FULL_COVERAGE_SCORE = 50;
/** Longer than a slow AI answer, shorter than the one-minute schedule. */
export const LOCK_MS = 55_000;
/** A story that failed for a technical reason waits this long, so the strongest one is not paid for again every run. */
export const RETRY_MS = 6 * 3600_000;
/** Counted in a run's result for a source page that is already out through the article writer. */
const DUPLICATE = "source page already published";
/** Original pages read per run at most, readable or not. */
export const MAX_PAGE_READS = 4;
/** One page read gets at most this long. */
export const READ_MS = 4_000;
/** All page reads of a run together, so the article writer that follows in the same slot still has its time. */
export const READ_TOTAL_MS = 8_000;
/** Shorter than this a page read is not worth starting. */
export const MIN_READ_MS = 1_000;
/** Kept free for the AI article and its saving after another page read. */
export const WRITE_RESERVE_MS = 9_000;

/** A queued item as the gate sees it. A Registry site speaks for its own company; anyone else must name one. */
function storyOf(it: any): GateStory {
  const ownSite = it.intel_sources?.category === "registry";
  return {
    url: it.url, host: hostOf(it.url).toLowerCase(), title: it.title, description: it.summary ?? "", ownSite,
    projectIds: ownSite ? [it.source_id] : companiesNamedIn(`${it.title}\n${it.summary ?? ""}`), publishedAt: it.published_at,
  };
}
/** A refused item is final: it leaves the queue and is never judged, read or paid for again. "unreadable": its page
    cannot be read, which says nothing about its subject. "declined": turned down by the Crypto Briefings job. */
export const reject = (ids: string[], relevance: "unrelated" | "unreadable" | "declined" = "unrelated") => db.from("intel_items").update({ status: "rejected", relevance }).in("id", ids);

/** One source item as the writer sees it, always with the original page's text. */
export function sourcePrompt(n: number, it: any, original: OriginalArticle, note = "", date: string | null | undefined = it.published_at) {
  const links = original.links.length ? `\nCited links:\n${original.links.map((l) => `- ${l.text}: ${l.url}`).join("\n")}` : "\nCited links: none";
  return `${n}. Source: ${it.intel_sources?.name}${note}\nPublished: ${date ?? "unknown"}\nTitle: ${it.title}\nDetails: ${(it.summary || "").slice(0, 900)}\nURL: ${it.url}\nOriginal article:\n${original.text}${links}`;
}
/** One AI call. `request.signal` ends the wait, so a slow answer can never be saved after the run has moved on. */
export async function askWriter(request: Request, gw: { apiKey: string }, instructions: string, prompt: string): Promise<AiOut[]> {
  const { createResponsesCall, RESEARCH_MODEL } = await import("@/research/responses");
  const { result } = createResponsesCall(request, { ...gw, model: RESEARCH_MODEL }, [{ role: "user", content: prompt }], instructions);
  const text = await untilAborted(result.text, request.signal);
  return (JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1)) as { items: AiOut[] }).items ?? [];
}
/** The article text within the link and length limits. */
export const finishBody = (body: string, cited: SourceLink[], url: string) => capWords(limitBodyLinks(body, cited, url), BRIEFING_MAX_WORDS);
export const impactOf = (o: AiOut) => (o.impact && ["High", "Medium", "Low"].includes(o.impact) ? o.impact : "Medium");
export const categoryOf = (o: AiOut) => (o.category && CATEGORIES.includes(o.category as never) ? o.category : "Ecosystem & Markets");

/** Writes at most one story: the strongest queued item that passes the gate, within the hour's, day's and publisher's
    limits shared with the rewrite and briefing jobs. Off-topic items are rejected in plain code, before any page read or AI call. */
/* The original page is read and judged before anything is taken for the story: its place, the half-hour write turn and
   the run's writing job. A story whose page cannot be read is skipped, never written from the feed summary, and the run
   moves on to the next best one. `unreadable` in the result counts those pages.
   `opts.run` comes from the quarter-hour publishing step: it is told about the AI call and can close the run, after
   which nothing more is saved but the released lock. `request.signal` ends the wait for the AI; `opts.deadline`
   (epoch ms) is when the step itself ends. */
type ProcessOptions = { resume?: boolean; run?: PublishRun; deadline?: number };
export async function processItems(request: Request, opts: ProcessOptions = {}) {
  const now = new Date();
  const { data: st } = await db.from("feed_sync_state").select("value").eq("key", "intel-process").maybeSingle();
  const state = (st?.value ?? {}) as { lockUntil?: number; pausedReason?: string; written?: unknown; failed?: Record<string, string> };
  if (state.pausedReason && !opts.resume) return { skipped: "paused", reason: state.pausedReason };
  if (state.lockUntil && state.lockUntil > now.getTime()) return { skipped: "locked" };
  const save = (v: object) => db.from("feed_sync_state").upsert({ key: "intel-process", value: v, updated_at: new Date().toISOString() });
  const lockUntil = now.getTime() + LOCK_MS;
  // The 24-hour list of written stories lives in this state row, so the limits hold between runs.
  const failed = Object.fromEntries(Object.entries(state.failed ?? {}).filter(([, at]) => now.getTime() - Date.parse(at) < RETRY_MS));
  const tally = storyTally(db, "intel-process", state.written, (written) => save({ lockUntil, written, failed }));
  await save({ lockUntil, written: tally.list(), failed });
  const done = async (r: Record<string, unknown>, extra: object = {}) => { await save({ lockUntil: 0, written: tally.list(), failed, lastRun: now.toISOString(), lastResult: r, ...extra }); return r; };
  try { return await writeOne(request, opts, { now, failed, tally, done }); }
  catch (e) {
    // Whatever went wrong, the lock and a place that led to nothing are given back.
    for (const w of tally.list()) if (w.pending) tally.release(w.url);
    await done({ error: String((e as Error)?.message ?? e).slice(0, 300) });
    throw e;
  }
}

type ProcessJob = { now: Date; failed: Record<string, string>; tally: ReturnType<typeof storyTally>; done: (r: Record<string, unknown>, extra?: object) => Promise<Record<string, unknown>> };
async function writeOne(request: Request, opts: ProcessOptions, { now, failed, tally, done }: ProcessJob): Promise<Record<string, unknown>> {
  const closed = () => !!opts.run && !opts.run.enter(false);
  const { data: queue } = await db.from("intel_items").select("id,source_id,url,title,summary,published_at,article_slug,intel_sources(name,website,priority,category)").eq("status", "new")
    .neq("source_id", CRYPTO_SOURCE) // general crypto news belongs to the Crypto Briefings job: neither written nor refused here
    .order("published_at", { ascending: false, nullsFirst: false }).limit(GATE_QUEUE);
  // An empty queue ends the run here: no article read, no AI call.
  if (!queue?.length) return done({ skipped: "nothing new" });
  // A saved article is retried as delivery, not another paid rewrite.
  const retry = queue.find((item: { article_slug?: string }) => item.article_slug);
  if (retry) {
    const { data: saved } = await db.from("intel_articles").select("slug,title,summary,body,category,verification,impact,entities,sources,published_at").eq("slug", retry.article_slug).eq("status", "published").maybeSingle();
    if (saved?.body?.trim()) {
      if (opts.run && !opts.run.enter()) return done({ skipped: "run closed" });
      try { await publishToFeed(saved); }
      catch { return done({ error: "Feed delivery failed; saved article remains queued." }); }
      await db.from("intel_items").update({ status: "used", relevance: "relevant" }).eq("id", retry.id);
      return done({ published: 1, recovered: true, article: { title: saved.title, url: `https://canton.w3ai.io/signals-v2/${saved.slug}` } });
    }
  }
  // The gate, before any page is read or AI call is made. Hypernative is covered in full but counts in the limits.
  const offTopic: string[] = [], passing: Candidate[] = [], heldByReason: Record<string, number> = {};
  for (const it of queue as any[]) {
    const story = storyOf(it), verdict = judgeSignal(story);
    if (verdict.ok || FULL_COVERAGE.has(it.source_id)) passing.push({ url: it.url, host: story.host, title: it.title, score: verdict.ok ? verdict.score : FULL_COVERAGE_SCORE, publishedAt: it.published_at ?? "" });
    else { offTopic.push(it.id); heldByReason[verdict.reason] = (heldByReason[verdict.reason] ?? 0) + 1; }
  }
  const today = await tally.today();
  // The same source page is never published twice. A page the article writer already published is refused for good;
  // one it is writing right now only waits for a later run. Plain code, before any page read or AI call.
  const fresh = (queue as any[]).filter((it) => !it.article_slug && passing.some((c) => c.url === it.url));
  if (fresh.length) {
    const own = new Set(tally.list());
    const others = today.filter((w) => !own.has(w));
    const out = await rewrittenAddresses(db, fresh.map((it) => it.url), new Date(now.getTime() - GATE_MAX_AGE_MS).toISOString());
    for (const w of others) if (!w.pending) out.add(sourceAddress(w.url));
    const writing = new Set(others.filter((w) => w.pending).map((w) => sourceAddress(w.url)));
    for (const it of fresh) {
      const address = sourceAddress(it.url);
      if (!out.has(address) && !writing.has(address)) continue;
      passing.splice(passing.findIndex((c) => c.url === it.url), 1);
      heldByReason[DUPLICATE] = (heldByReason[DUPLICATE] ?? 0) + 1;
      if (out.has(address)) offTopic.push(it.id);
    }
  }
  if (offTopic.length) await reject(offTopic);
  let rejected = offTopic.length;
  const gated = { eligible: passing.length, heldByReason, unreadable: 0 };
  /** The best story not tried in this run, within the limits. */
  const tried = new Set<string>();
  const pick = (written: typeof today) => pickWithinLimits(passing.filter((c) => !failed[c.url] && !tried.has(c.url)), written, Math.min(1, roomNow(written)))[0];
  let picked = pick(today);
  // Passing stories the limits leave out stay queued for a later run.
  if (!picked) return done({ published: 0, review: 0, rejected, ...gated });
  const nextAfter = await writeWait(db, "feed_sync_state", "intel", now.getTime());
  if (nextAfter) return done({ published: 0, review: 0, rejected, waiting: "interval", nextAfter, ...gated });

  const gw = (await import("@/lib/server/ai-gateway")).aiGateway();
  if (!gw) return done({ error: "AI not configured" });
  // Read the original article, so the rewrite has the full story and the links it cites. Nothing is taken for a story
  // yet; one whose page is unreadable, off topic or undated costs a read, and the next best one is tried.
  let ready: { item: any; original: OriginalArticle; date: string } | undefined, reads = 0, spent = 0, undated = 0;
  while (picked && !ready && reads < MAX_PAGE_READS) {
    // After the first read another one starts only when the time for writing stays free.
    const spare = reads && opts.deadline !== undefined ? opts.deadline - Date.now() - WRITE_RESERVE_MS : READ_MS;
    const readMs = Math.floor(Math.min(READ_MS, READ_TOTAL_MS - spent, spare));
    if (readMs < MIN_READ_MS) break;
    const url: string = picked.url, same = (queue as any[]).filter((it) => it.url === url), item = same[0], started = Date.now();
    tried.add(url); reads++;
    const page = await readOriginal(url, readMs);
    spent += Date.now() - started;
    if (closed()) return done({ skipped: "run closed", ...gated });
    if (!page.ok) {
      gated.unreadable++;
      if (page.permanent) { await reject(same.map((it) => it.id), "unreadable"); rejected++; }
      else failed[url] = now.toISOString();
    } else {
      const date = articlePublishedAt(item.source_id, page.article.published_at, now.toISOString());
      // The gate again with the original's text, still before the AI call.
      const verdict = FULL_COVERAGE.has(item.source_id) ? undefined : judgeSignal(storyOf(item), page.article.text);
      if (!date) { undated++; failed[url] = now.toISOString(); }
      else if (verdict && !verdict.ok) {
        await reject([item.id]); rejected++;
        heldByReason[verdict.reason] = (heldByReason[verdict.reason] ?? 0) + 1;
      } else { ready = { item, original: page.article, date }; break; }
    }
    if (reads < MAX_PAGE_READS) picked = pick(await tally.today());
  }
  if (!picked || !ready) return done({ published: 0, review: 0, rejected, ...gated, ...(undated && !gated.unreadable ? { error: "Hypernative original publication date unavailable; source retained for retry." } : {}) });
  // No time is left for an answer: the story keeps its place in the queue and nothing is paid for.
  if (request.signal.aborted) return done({ skipped: "no time left to write", ...gated });
  const items = [ready.item], originals = [ready.original], articleDates = [ready.date];
  const cited: SourceLink[][] = originals.map((o) => o.links);
  const story = { url: picked.url, host: picked.host, title: picked.title };
  if (!await tally.reserve(story)) return done({ published: 0, review: 0, rejected, waiting: "another job used the last place", ...gated });
  /** Ends a run that wrote nothing: its place is free again. */
  const giveUp = (r: Record<string, unknown>, extra: object = {}) => {
    tally.release(story.url);
    if (r["error"] && !closed()) failed[story.url] = now.toISOString();
    return done({ unreadable: gated.unreadable, ...r }, extra);
  };
  if (closed()) return giveUp({ skipped: "run closed" });
  if (!await takeWriteTurn(db, "feed_sync_state", "intel", now.getTime())) return giveUp({ skipped: "interval" });
  opts.run?.wrote();
  const prompt = items.map((it: any, i: number) => {
    const note = FULL_COVERAGE.has(it.source_id) ? "\nEditorial note: Canton Signals covers this source in full; treat this item as relevant." : "";
    const promptDate = it.source_id === "hypernative" ? articleDates[i] : it.published_at;
    return sourcePrompt(i + 1, it, originals[i]!, note, promptDate);
  }).join("\n\n");
  let out: AiOut[] = [];
  try {
    out = await askWriter(request, gw, INSTRUCTIONS, prompt);
  } catch (e) {
    const code = statusOf(e);
    if (code === 402 || code === 403) return giveUp({ paused: code }, { pausedReason: `AI ${code}`, pausedAt: now.toISOString() });
    return giveUp({ error: String((e as Error)?.message ?? e).slice(0, 300) });
  }
  const since = new Date(now.getTime() - 7 * 86400_000).toISOString();
  // The week's other items are only needed to see whether another source reports the same event; an official
  // (P0) source is "Official source" whatever they say, so nothing is read for it.
  const needsRecent = (items as any[]).some((it) => (it.intel_sources?.priority ?? "P1") !== "P0");
  // Crypto Compass is read apart and only with the stories the broad collection rule keeps: its general crypto news must
  // not push the other sources out of this read, or count as a second source where it never did.
  const RECENT = "id,title,source_id,url,published_at,intel_sources(name)";
  const [others, crypto] = needsRecent ? await Promise.all([
    db.from("intel_items").select(RECENT).neq("source_id", CRYPTO_SOURCE).gte("first_detected_at", since).limit(2000),
    db.from("intel_items").select(`${RECENT},summary`).eq("source_id", CRYPTO_SOURCE).gte("first_detected_at", since).order("first_detected_at", { ascending: false }).limit(1000),
  ]) : [{ data: [] }, { data: [] }];
  const recent: any[] = [...(others.data ?? []), ...(crypto.data ?? []).filter((r: any) => CANTON_RX.test(`${r.title} ${r.summary ?? ""}`))];
  let published = 0, review = 0, article: { title: string; url: string } | undefined;
  for (const [i, it] of (items as any[]).entries()) {
    const o = out.find((x) => x.n === i + 1);
    if (o?.body) o.body = finishBody(o.body, cited[i] ?? [], it.url);
    // The writer may decline a weak story: it is rejected for good and its place is free again.
    if (!(o?.relevant || FULL_COVERAGE.has(it.source_id)) || !o?.headline || !o?.body) { if (closed()) return giveUp({ skipped: "run closed" }); rejected++; tally.release(it.url); await reject([it.id]); continue; }
    const pri = it.intel_sources?.priority ?? "P1";
    const v = verificationOf(pri, it.title, recent, it.source_id);
    const impact = impactOf(o);
    const category = categoryOf(o);
    const support = v === "Corroborated" ? recent.filter((r) => r.source_id !== it.source_id && r.id !== it.id && [...new Set(r.title.toLowerCase().split(/\W+/))].filter((w) => (w as string).length > 3 && it.title.toLowerCase().includes(w as string)).length >= 3).slice(0, 4) : [];
    const sourceDate = it.source_id === "hypernative" ? articleDates[i] : it.published_at;
    const sources = [{ name: it.intel_sources?.name, url: it.url, published_at: sourceDate }, ...support.map((r: any) => ({ name: r.intel_sources?.name, url: r.url, published_at: r.published_at }))];
    const slug = feedSlug(o.headline);
    const status = needsReview(impact, v) ? "review" : "published";
    if (opts.run && !opts.run.enter(status === "published")) return giveUp({ skipped: "run closed" });
    if (it.source_id === "hypernative") await db.from("intel_items").update({ published_at: articleDates[i] }).eq("id", it.id);
    const { error } = await db.from("intel_articles").upsert({ slug, title: o.headline, summary: o.summary ?? "", body: o.body, category, verification: v, impact, entities: (o.entities ?? []).slice(0, 12), sources, item_ids: [it.id, ...support.map((r: any) => r.id)], status, published_at: articleDates[i]!, updated_at: now.toISOString() }, { onConflict: "slug", ignoreDuplicates: true });
    if (error) return giveUp({ error: "Article save failed; source retained for retry." });
    await tally.confirm(story);
    await db.from("intel_items").update({ article_slug: slug, relevance: "relevant" }).eq("id", it.id);
    if (status === "published") {
      try {
        const { data: saved, error: readError } = await db.from("intel_articles").select("slug,title,summary,body,category,verification,impact,entities,sources,published_at").eq("slug", slug).eq("status", "published").maybeSingle();
        if (readError || !saved) throw new Error("Saved article unavailable");
        await publishToFeed(saved);
      } catch {
        return done({ error: "Feed delivery failed; completed article retained for reconciliation.", unreadable: gated.unreadable });
      }
    }
    await db.from("intel_items").update({ status: "used", relevance: "relevant", article_slug: slug }).eq("id", it.id);
    if (status === "review") review++; else { published++; article = { title: o.headline, url: `https://canton.w3ai.io/signals-v2/${slug}` }; }
  }
  return done({ published, review, rejected, ...gated, ...(article ? { article } : {}) });
}

export type FeedArticle = { slug: string; title: string; summary: string; body: string; category: string; verification: string; impact: string; entities: string[]; sources: { name?: string; url: string; published_at?: string | null }[]; published_at: string };
/** Mirrors a published V2 article into the Canton Signal Feed (source "Infiniti") with a ready article row. */
export async function publishToFeed(a: FeedArticle) {
  if (!a.body.trim()) throw new Error("Cannot publish an article without a completed body.");
  const url = `https://canton.w3ai.io/signals-v2/${a.slug}`;
  const lead = a.sources[0], desk = deskOf(lead?.url);
  const links = a.sources.map((s) => ({ source: s.name || hostOf(s.url), url: s.url }));
  const markdown = a.body; // sources live in the attribution box, never repeated in the body
  const item = { id: hashId("infiniti:" + a.slug), url, title: a.title, description: a.summary, host: "canton.w3ai.io", source_type: "muse", project_ids: [], published_at: a.published_at,
    meta: { muse: true, generator: "infiniti", kind: "intelligence", ...(desk ? { desk } : {}), slug: a.slug, source_name: lead?.name || "Infiniti", source_url: lead?.url || null, source_links: links, intel: { category: a.category, verification: a.verification, impact: a.impact, entities: a.entities } } };
  const article = { url, status: "ok", error: null, attempts: 1, article: { title: a.title, description: a.summary, language: "en", sourceUrl: lead?.url, publisher: lead?.name, statusCode: 200, publishedTime: a.published_at, modifiedTime: a.published_at, author: "Infiniti Research", markdown, truncated: false, rewritten: true, muse: true } };
  const saved = await db.from("feed_articles").upsert(article, { onConflict: "url" });
  if (saved.error) throw saved.error;
  const listed = await db.from("feed_items").upsert(item, { onConflict: "id" });
  if (listed.error) throw listed.error;
}

export async function backfillFeed() {
  return deliverMissingArticles(db, publishToFeed);
}

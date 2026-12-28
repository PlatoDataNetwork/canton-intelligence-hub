/* Crypto Briefings: general crypto news from Crypto Compass, in addition to the quarter-hour Canton signal.
   At most one article per call and WINDOW_MAX per half-hour window, whoever calls and however often. The job has its
   own feed_sync_state row (lock, written stories, last result) and never takes or counts a place in the limits, the
   writing clock or the slot of the Canton jobs. It only reads their lists, so no page or event is published twice. */
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { feedSlug } from "@/lib/feed-slug";
import { untilAborted, type PublishRun } from "@/research/publish-run";
import { citedAddresses, rewrittenAddresses } from "@/research/published-sources.server";
import { PUBLISH_BUDGET_MS, SAVE_MS, attempt } from "@/research/signal-publish.server";
import { sourceAddress } from "@/research/source-address";
import { GATE_MAX_AGE_MS, sameEvent } from "@/research/story-gate";
import { writtenLastDay } from "@/research/story-limits.server";
import { LOCK_MS, MAX_PAGE_READS, MIN_READ_MS, READ_MS, READ_TOTAL_MS, RETRY_MS, WRITE_RESERVE_MS, WRITING_RULES, askWriter, categoryOf, finishBody, impactOf, publishToFeed, reject, sourcePrompt, statusOf, type AiOut, type FeedArticle } from "./engine.server";
import { CRYPTO_SOURCE, judgeCrypto, namesCanton, titleWords, verificationOf } from "./intel";
import { readOriginal, type OriginalArticle } from "./source-links";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const db = supabaseAdmin as any;
const TABLE = "feed_sync_state";
export const CRYPTO_KEY = "crypto-briefings";
export const WINDOW_MS = 30 * 60_000;
/** Articles per half-hour window (:00-:29, :30-:59), the owner's limit. */
export const WINDOW_MAX = 3;
const DAY_MS = 86_400_000;
/** Only stories this young are used. */
const ITEM_MAX_AGE_MS = DAY_MS;
/** No second article about an event published this recently, by any job. */
const EVENT_MS = 2 * DAY_MS;
/** A second story is drafted only after the writer declined the first, and only with this much time left. */
const MAX_DRAFTS = 2, SECOND_DRAFT_MS = 11_000;
/** A refused AI account is asked again after this long. */
const PAUSE_MS = 3_600_000;
/** Related headlines shown to the writer, so it can tell that an event was covered under other words. */
const HEADLINES_SHOWN = 40;

const INSTRUCTIONS = `You are the Canton Signals crypto desk. The numbered source item is general crypto and digital-asset news. It is relevant when it reports real news about cryptocurrencies, blockchains, stablecoins, tokenization, exchanges, DeFi, custody, security incidents or their regulation. It does not have to mention the Canton Network: never add a connection to Canton that the item does not report, and use the category "Canton Network" only for news about it. It is not relevant, and you decline it, when it is mainly a price prediction, chart or technical analysis, trade idea, how-to guide, list, roundup, promotion, event advertisement or opinion without news, or when it reports the same event as one of the "Already published" headlines. Write in English. ${WRITING_RULES}`;

export type CryptoWritten = { at: string; url: string; title: string; headline: string };
type State = { rev: string; lockUntil: number; written: CryptoWritten[]; failed: Record<string, string>; pausedUntil?: number; pausedReason?: string; lastRun?: string; lastResult?: unknown };
type Item = { id: string; url: string; title: string; summary: string | null; published_at: string; status: string; relevance: string | null; article_slug: string | null; intel_sources?: { name?: string; priority?: string } };
type Result = Record<string, unknown>;

const windowOf = (at: number) => Math.floor(at / WINDOW_MS);
const inWindow = (written: CryptoWritten[], now: number) => written.filter((w) => windowOf(Date.parse(w.at)) === windowOf(now)).length;
const entry = (it: Item) => ({ url: it.url, title: it.title, summary: it.summary ?? "", published_at: it.published_at });

/** The job's state row. Every save is made only if the row is still the one this run last saw, so of two calls that
    read it together one gets the lock, and a run whose lock ran out can no longer count or publish anything. */
async function openState(now: number) {
  const { data, error } = await db.from(TABLE).select("value").eq("key", CRYPTO_KEY).maybeSingle();
  if (error) throw new Error(`Crypto state read failed: ${error.message}`);
  let state = data?.value as State | undefined;
  const save = async (patch: Partial<State>): Promise<boolean> => {
    const base = state ?? { written: [], failed: {}, lockUntil: 0 }, next: State = { ...base, ...patch, rev: crypto.randomUUID() }, updated_at = new Date().toISOString();
    if (!state) {
      const added = await db.from(TABLE).insert({ key: CRYPTO_KEY, value: next, updated_at });
      if (added.error?.code === "23505") return false;
      if (added.error) throw new Error(`Crypto state save failed: ${added.error.message}`);
    } else {
      const changed = await db.from(TABLE).update({ value: next, updated_at }).eq("key", CRYPTO_KEY).eq("value->>rev", state.rev).select("key");
      if (changed.error) throw new Error(`Crypto state save failed: ${changed.error.message}`);
      if (!changed.data?.length) return false;
    }
    state = next;
    return true;
  };
  return {
    save,
    written: () => (state?.written ?? []).filter((w) => now - Date.parse(w.at) < EVENT_MS),
    failed: Object.fromEntries(Object.entries(state?.failed ?? {}).filter(([, at]) => now - Date.parse(at) < RETRY_MS)) as Record<string, string>,
    lockUntil: state?.lockUntil ?? 0, pausedUntil: state?.pausedUntil ?? 0, pausedReason: state?.pausedReason,
  };
}
type Store = Awaited<ReturnType<typeof openState>>;

/** What is out already, or being written by another job right now. */
async function readPublished(urls: string[], own: CryptoWritten[], now: number, citedMs: number) {
  const [articles, others, cited, rewritten] = await Promise.all([
    db.from("feed_articles").select("url,title:article->>title").eq("status", "ok").gte("updated_at", new Date(now - EVENT_MS).toISOString()).order("updated_at", { ascending: false }).limit(1000),
    writtenLastDay(db),
    citedAddresses(db, new Date(now - citedMs).toISOString()),
    rewrittenAddresses(db, urls, new Date(now - GATE_MAX_AGE_MS).toISOString()),
  ]);
  if (articles.error) throw new Error(`Published articles read failed: ${articles.error.message}`);
  const done = others.filter((w) => !w.pending), writing = others.filter((w) => w.pending);
  const headlines = ((articles.data ?? []) as { title: string | null }[]).flatMap((a) => a.title ?? []);
  const events = [...new Set([...headlines, ...done.map((w) => w.title), ...own.flatMap((w) => [w.title, w.headline])])];
  const taken = new Set([...cited, ...rewritten, ...[...done, ...own].map((w) => sourceAddress(w.url))]);
  const busy = new Set(writing.map((w) => sourceAddress(w.url)));
  return {
    headlines: events,
    /** Why a story may not be written: for good, or ("wait") only while another job is still at it. */
    clash(url: string, titles: string[]): { reason: string; wait?: true } | null {
      const address = sourceAddress(url), same = (list: string[]) => titles.some((t) => list.some((e) => sameEvent(t, e)));
      if (taken.has(address)) return { reason: "source page already published" };
      if (same(events)) return { reason: "event already covered" };
      return busy.has(address) || same(writing.map((w) => w.title)) ? { reason: "being written by another job", wait: true } : null;
    },
  };
}

/** Writes at most one Crypto Briefing inside the same time budget as the quarter-hour step. */
export async function runCryptoBriefing(request: Request, opts: { budgetMs?: number } = {}): Promise<Result> {
  const budget = opts.budgetMs ?? PUBLISH_BUDGET_MS, deadline = Date.now() + budget;
  const out = await attempt(budget, () => {}, (run) => locked(request, run, deadline), (r) => r["published"] === 1);
  if (out.error) throw new Error(out.error);
  // The closed run can no longer publish; if it never ends, its lock runs out by itself.
  return out.result ?? { published: 0, skipped: "time limit" };
}

async function locked(request: Request, run: PublishRun, deadline: number): Promise<Result> {
  const now = Date.now(), store = await openState(now);
  if (store.pausedUntil > now) return { published: 0, skipped: "paused", reason: store.pausedReason };
  if (store.lockUntil > now) return { published: 0, skipped: "locked" };
  if (inWindow(store.written(), now) >= WINDOW_MAX) return { published: 0, skipped: "half-hour limit reached" };
  if (!await store.save({ lockUntil: now + LOCK_MS, written: store.written(), failed: store.failed, pausedUntil: 0 })) return { published: 0, skipped: "locked" };
  const close = (lastResult: Result, extra: Partial<State> = {}) => store.save({ lockUntil: 0, failed: store.failed, lastRun: new Date(now).toISOString(), lastResult, ...extra });
  try {
    const { pause, ...result } = await writeOne(request, run, deadline, now, store) as Result & { pause?: string };
    await close(result, pause ? { pausedUntil: now + PAUSE_MS, pausedReason: pause } : {});
    return result;
  } catch (e) {
    await close({ published: 0, error: String((e as Error)?.message ?? e).slice(0, 300) }).catch(() => {});
    throw e;
  }
}

async function writeOne(request: Request, run: PublishRun, deadline: number, now: number, store: Store): Promise<Result> {
  const left = () => deadline - Date.now(), closed = () => !run.enter(false);
  const { data, error } = await db.from("intel_items").select("id,source_id,url,title,summary,published_at,status,relevance,article_slug,intel_sources(name,website,priority,category)")
    .eq("source_id", CRYPTO_SOURCE).in("status", ["new", "rejected"]).gte("published_at", new Date(now - ITEM_MAX_AGE_MS).toISOString())
    .order("published_at", { ascending: false }).limit(1000);
  if (error) throw new Error(`Crypto queue read failed: ${error.message}`);
  const rows = (data ?? []) as Item[];

  // A saved article whose delivery failed is delivered, not written again.
  const undelivered = rows.find((it) => it.status === "new" && it.article_slug);
  if (undelivered) {
    const { data: saved } = await db.from("intel_articles").select("slug,title,summary,body,category,verification,impact,entities,sources,published_at").eq("slug", undelivered.article_slug).eq("status", "published").maybeSingle();
    if (saved?.body?.trim()) return { ...await deliver(undelivered, saved, run, store), recovered: true };
  }

  // "unrelated" was the Canton desk's verdict and says nothing here, so such a story gets one try; whatever this job
  // turns down is stored under another word and never comes back. A story that names Canton goes first.
  const usable = rows.filter((it) => !it.article_slug && !store.failed[it.url] && (it.status === "new" || it.relevance === "unrelated"));
  if (!usable.length) return { published: 0, skipped: "nothing new" };
  const canton = usable.filter((it) => namesCanton(entry(it))), queue = [...canton, ...usable.filter((it) => !canton.includes(it))];

  const gw = (await import("@/lib/server/ai-gateway")).aiGateway();
  if (!gw) return { published: 0, error: "AI not configured" };
  const published = await readPublished(queue.map((it) => it.url), store.written(), now, GATE_MAX_AGE_MS);
  const refused: string[] = [], heldByReason: Record<string, number> = {};
  const count = (reason: string) => { heldByReason[reason] = (heldByReason[reason] ?? 0) + 1; };
  const refuse = (it: Item, reason: string) => { refused.push(it.id); count(reason); };
  let reads = 0, spent = 0, unreadable = 0, drafts = 0;
  const end = async (r: Result): Promise<Result> => {
    for (let i = 0; i < refused.length && !closed(); i += 100) await reject(refused.slice(i, i + 100), "declined");
    return { published: 0, ...r, reads, unreadable, drafts, heldByReason };
  };

  for (const it of queue) {
    if (reads >= MAX_PAGE_READS || drafts >= MAX_DRAFTS || (drafts && left() < SECOND_DRAFT_MS)) break;
    // Plain code first: neither a page read nor an AI call for a story that cannot be used.
    const verdict = judgeCrypto(entry(it));
    if (!verdict.ok) { refuse(it, verdict.reason); continue; }
    const clash = published.clash(it.url, [it.title]);
    if (clash) { if (clash.wait) count(clash.reason); else refuse(it, clash.reason); continue; }

    const readMs = Math.floor(Math.min(READ_MS, READ_TOTAL_MS - spent, left() - WRITE_RESERVE_MS));
    if (readMs < MIN_READ_MS) break;
    const started = Date.now(), page = await readOriginal(it.url, readMs);
    reads++; spent += Date.now() - started;
    if (closed()) return { published: 0, skipped: "run closed" };
    if (!page.ok) {
      unreadable++;
      if (page.permanent) await reject([it.id], "unreadable"); else store.failed[it.url] = new Date().toISOString();
      continue;
    }
    const full = judgeCrypto(entry(it), page.article.text);
    if (!full.ok) { refuse(it, full.reason); continue; }

    drafts++;
    let o: AiOut | undefined;
    try {
      // Waited on directly as well: a time limit that only travels inside the request can be lost before it fires.
      const limit = AbortSignal.timeout(Math.max(250, left() - SAVE_MS));
      o = (await untilAborted(askWriter(new Request(request.url, { signal: limit }), gw, INSTRUCTIONS, promptOf(it, page.article, published.headlines)), limit)).find((x) => x.n === 1);
    } catch (e) {
      if (closed()) return { published: 0, skipped: "run closed" };
      const code = statusOf(e), message = String((e as Error)?.message ?? e).slice(0, 300);
      if (code === 402 || code === 403) return end({ error: message, pause: `AI ${code}` });
      if (code !== 429) store.failed[it.url] = new Date().toISOString();
      return end({ error: message });
    }
    if (closed()) return { published: 0, skipped: "run closed" };
    if (!o?.relevant || !o.headline || !o.body) { refuse(it, "declined by the writer"); continue; }

    // Another job may have published in the meantime, and our own headline may match one the source's did not.
    const slug = feedSlug(o.headline), again = await readPublished([it.url], store.written(), now, EVENT_MS);
    const { data: sameSlug } = await db.from("intel_articles").select("slug").eq("slug", slug).maybeSingle();
    const late = again.clash(it.url, [it.title, o.headline]) ?? (sameSlug ? { reason: "event already covered" } : null);
    if (late) { if ("wait" in late) count(late.reason); else refuse(it, late.reason); continue; }

    const article: FeedArticle = {
      slug, title: o.headline, summary: o.summary ?? "", body: finishBody(o.body, page.article.links, it.url), category: categoryOf(o),
      // Only the page that was read is credited: listing other reports would also mark them as used for the Canton jobs.
      verification: verificationOf(it.intel_sources?.priority ?? "P1", it.title, [], CRYPTO_SOURCE), impact: impactOf(o), entities: (o.entities ?? []).slice(0, 12),
      sources: [{ name: it.intel_sources?.name ?? "Crypto Compass", url: it.url, published_at: it.published_at }], published_at: "",
    };
    return end(await deliver(it, article, run, store, true));
  }
  return end({});
}

function promptOf(it: Item, original: OriginalArticle, headlines: string[]) {
  const own = titleWords(it.title);
  const related = headlines.filter((h) => [...titleWords(h)].filter((w) => own.has(w)).length >= 2).slice(0, HEADLINES_SHOWN);
  return `${sourcePrompt(1, it, original)}\n\nAlready published:\n${related.map((h) => `- ${h}`).join("\n") || "none"}`;
}

/** Makes one article visible. Its place in the half hour is counted first, at the moment it is published: if anything
    after that fails the place stays used, so the limit can never be passed. */
async function deliver(it: Item, article: FeedArticle, run: PublishRun, store: Store, fresh = false): Promise<Result> {
  const at = Date.now(), others = store.written().filter((w) => w.url !== it.url);
  if (inWindow(others, at) >= WINDOW_MAX) return { published: 0, skipped: "half-hour limit reached" };
  if (!run.enter()) return { published: 0, skipped: "run closed" };
  const time = new Date(at).toISOString();
  if (!await store.save({ written: [...others, { at: time, url: it.url, title: it.title, headline: article.title }] })) return { published: 0, skipped: "lock lost" };
  if (fresh) {
    article.published_at = time;
    const { error } = await db.from("intel_articles").insert({ ...article, item_ids: [it.id], status: "published", updated_at: time });
    if (error) return { published: 0, error: `Article save failed: ${error.message}` };
    await db.from("intel_items").update({ status: "new", article_slug: article.slug, relevance: "relevant" }).eq("id", it.id);
  }
  try { await publishToFeed(article); }
  catch { return { published: 0, error: "Feed delivery failed; saved article remains queued." }; }
  await db.from("intel_items").update({ status: "used", relevance: "relevant" }).eq("id", it.id);
  return { published: 1, article: { title: article.title, url: `https://canton.w3ai.io/signals-v2/${article.slug}` } };
}

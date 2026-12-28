/* The one place a new signal becomes visible: at most ONE per quarter-hour slot, whoever calls and however often.
   Order: a waiting Muse briefing, the intel desk, one article rewrite, a briefing, otherwise one waiting GitHub
   activity. The first that really makes a signal visible ends the run. At most one writing job per run
   (`aiCalls` is more than 1 when the article writer had to reword copied passages, or tried a second story after its
   first draft was refused: still the same job and at most one article). An intel or article run in which no page
   could be read calls no AI and is no writing job, so the next step may still follow it.
   The gate, the shared story limits and each job's 30-minute writing clock are the jobs' own and are not touched here. */
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { publishGate, type PublishRun } from "./publish-run";
import { releaseWaiting } from "./signal-queue.server";

export const SLOT_MS = 15 * 60_000;
/** The host stops background work about 30 seconds after the scheduler is answered; the run ends itself before that. */
export const PUBLISH_BUDGET_MS = 24_000;
/** Always kept back for the GitHub fallback and the run's own record. */
export const FALLBACK_RESERVE_MS = 3_000;
/** A writing job is not started with less than this left for it. */
const MIN_WRITE_MS = 6_000;
/** Kept back inside a writing job for saving what the AI returned. */
export const SAVE_MS = 2_500;
/** One feed_sync_state row per slot: its insert is the claim, its value the run's record. */
export const SLOT_PREFIX = "signal-slot:";
export const RUNS_KEPT = 200;
const TABLE = "feed_sync_state";

export type PublishedSignal = { type: "muse" | "intel" | "article" | "briefing" | "github"; title: string; url: string };
export type PublishRecord = { slot: string; startedAt: string; finishedAt?: string; ms?: number; state: "running" | "done"; published: PublishedSignal | null; reason?: string; steps: Record<string, string>; aiCalls: number };
type Options = { budgetMs?: number; reserveMs?: number };
type Outcome<T> = { result?: T; error?: string; late?: boolean; uncertain: boolean };

export const slotOf = (now: number) => new Date(Math.floor(now / SLOT_MS) * SLOT_MS).toISOString();
const message = (e: unknown) => String((e as Error)?.message ?? e).slice(0, 200);

/** Runs one step with a hard end. A step that is still running then is closed: it can no longer make anything
    visible. `uncertain` is true only when it had already begun a visible write, or began one and did not finish it. */
export async function attempt<T>(ms: number, onWrite: () => void, task: (run: PublishRun) => Promise<T>, published: (r: T) => boolean): Promise<Outcome<T>> {
  const gate = publishGate(onWrite);
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<"late">((resolve) => { timer = setTimeout(() => resolve("late"), Math.max(0, ms)); });
  try {
    const work = task(gate.run);
    work.catch(() => {}); // a step left behind must not surface as an unhandled failure
    const result = await Promise.race([work, late]);
    if (result === "late") return { late: true, uncertain: gate.close() };
    return { result, uncertain: gate.committing && !published(result) };
  } catch (e) {
    return { error: message(e), uncertain: gate.committing };
  } finally {
    clearTimeout(timer);
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Json = Record<string, any>;
/** Why a job published nothing, in a few words, for the run's record. `drafted`: it called the AI. */
function why(r: Json | undefined, drafted: boolean): string {
  if (!r) return "no result";
  if (r["error"]) return `error: ${String(r["error"]).slice(0, 120)}`;
  if (r["skipped"]) return `skipped: ${r["skipped"]}`;
  if (r["paused"]) return `paused: ${r["paused"]}`;
  if (r["waiting"]) return `waiting: ${r["waiting"]}`;
  if (r["review"]) return "written, held for review";
  if (r["unreadable"] && !drafted) return "no readable source";
  if (Number(r["failed"] ?? 0) > Number(r["unreadable"] ?? 0)) return "failed";
  if (r["rejected"] || Object.keys(r["heldByReason"] ?? {}).length) return "declined or refused";
  return "nothing to write";
}

/** Publishes at most one signal for the current 15-minute UTC slot. A second call in the same slot does nothing. */
export async function runSignalPublish(request: Request, opts: Options = {}) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const db = supabaseAdmin as any;
  const started = Date.now(), budget = opts.budgetMs ?? PUBLISH_BUDGET_MS, reserve = opts.reserveMs ?? FALLBACK_RESERVE_MS;
  const left = () => budget - (Date.now() - started);
  const slot = slotOf(started), key = SLOT_PREFIX + slot;
  const record: PublishRecord = { slot, startedAt: new Date(started).toISOString(), state: "running", published: null, steps: {}, aiCalls: 0 };

  // The claim: a plain insert of this slot's row. The key is unique, so of any number of calls only one gets it.
  // A run that dies holds only its own slot's row; the next slot has another key.
  const claim = await db.from(TABLE).insert({ key, value: record, updated_at: record.startedAt });
  if (claim.error) {
    if (claim.error.code === "23505") return { skipped: "slot already used", slot };
    throw new Error(`Slot claim failed: ${claim.error.message}`);
  }

  let uncertain = "";
  const onWrite = () => { record.aiCalls++; };
  const done = (type: PublishedSignal["type"], title: unknown, url: unknown) => { record.published = { type, title: String(title ?? "").slice(0, 200), url: String(url ?? "") }; };
  /** One writing job, unless a signal is out already, a writing job already ran, or too little time is left for one. */
  const write = async <T extends Json>(name: string, task: (run: PublishRun, ms: number) => Promise<T>, published: (r: T) => boolean): Promise<T | undefined> => {
    if (record.published || uncertain) return undefined;
    if (record.aiCalls) { record.steps[name] = "skipped: one writing job per run"; return undefined; }
    const ms = left() - reserve;
    if (ms < Math.min(MIN_WRITE_MS, budget / 4)) { record.steps[name] = "skipped: too little time left"; return undefined; }
    const out = await attempt(ms, onWrite, (run) => task(run, ms), published);
    if (out.uncertain) uncertain = name;
    const ok = !!out.result && published(out.result);
    record.steps[name] = ok ? "published" : out.late ? "stopped: time limit" : out.error ? `error: ${out.error}` : why(out.result, record.aiCalls > 0);
    return ok ? out.result : undefined;
  };
  const origin = request.url;
  const until = (ms: number) => new Request(origin, { signal: AbortSignal.timeout(Math.max(250, ms - SAVE_MS)) });

  try {
    // 1. A ready-made Muse briefing that is waiting: no AI.
    const muse = await attempt(left() - reserve, onWrite, (run) => releaseWaiting(db, "muse", Date.now(), run), (r) => !!r);
    if (muse.result) done("muse", muse.result.title, muse.result.url);
    record.steps["muse"] = muse.result ? "published" : muse.error ? `error: ${muse.error}` : muse.late ? "stopped: time limit" : "nothing waiting";
    if (muse.uncertain) uncertain = "muse";

    // 2. The intel desk. "Published" only: an article held for review, a declined story or a failure moves on.
    const intel = await write("intel", async (run, ms) => (await import("@/intel/engine.server")).processItems(until(ms), { run, deadline: Date.now() + ms }) as Promise<Json>, (r) => r["published"] === 1);
    if (intel) done("intel", intel["article"]?.title, intel["article"]?.url);

    // 3. One article rewrite, without headline repair.
    const rewrite = await write("article", async (run, ms) => (await import("./rewrite.server")).runRewriteBatch(new Request(origin), { budgetMs: Math.max(250, ms - 500), limit: 1, retitle: false, run }) as Promise<Json>, (r) => r["ok"] === 1);
    if (rewrite) done("article", rewrite["stories"]?.[0]?.title, rewrite["stories"]?.[0]?.url);

    // 4. A briefing.
    const briefing = await write("briefing", async (run, ms) => (await import("./briefing.server")).runBriefing(until(ms), { run }) as Promise<Json>, (r) => typeof r["published"] === "string");
    if (briefing) done("briefing", briefing["title"], briefing["published"]);

    // 5. Otherwise one waiting GitHub activity. Not when a step above may still have published: the slot stays at one.
    if (!record.published && !uncertain) {
      const github = await attempt(Math.max(1_000, left() - 500), onWrite, (run) => releaseWaiting(db, "github", Date.now(), run), (r) => !!r);
      if (github.result) done("github", github.result.title, github.result.url);
      record.steps["github"] = github.result ? "published" : github.error ? `error: ${github.error}` : github.late ? "stopped: time limit" : "nothing waiting";
      if (github.uncertain) uncertain = "github";
    }
    if (!record.published) record.reason = uncertain ? `outcome of "${uncertain}" unknown; nothing else published in this slot` : "nothing to publish";
    return record;
  } catch (e) {
    record.reason = `run failed: ${message(e)}`;
    throw e;
  } finally {
    // Always written: what was published (type, title, url) or why nothing was. The newest RUNS_KEPT slots are kept.
    record.state = "done"; record.finishedAt = new Date().toISOString(); record.ms = Date.now() - started;
    try {
      await db.from(TABLE).update({ value: record, updated_at: record.finishedAt }).eq("key", key);
      await db.from(TABLE).delete().like("key", `${SLOT_PREFIX}%`).lt("key", SLOT_PREFIX + slotOf(started - RUNS_KEPT * SLOT_MS));
    } catch (e) { console.error("Signal publish record failed", message(e)); }
  }
}

/** The last runs, newest first: the pace can be read from here. */
export async function recentPublishRuns(limit = RUNS_KEPT): Promise<PublishRecord[]> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (supabaseAdmin as any).from(TABLE).select("value").like("key", `${SLOT_PREFIX}%`).order("key", { ascending: false }).limit(limit);
  if (error) throw new Error(`Publish record read failed: ${error.message}`);
  return ((data ?? []) as { value: PublishRecord }[]).map((r) => r.value);
}

/* The one rule for how often this site may write with AI: each writing job (articles, headline repair, briefings,
   intel) waits at least 20 minutes between turns and takes at most three turns in any rolling 60 minutes, whoever
   starts it: a schedule, a resume or a request by hand. This file is the same on every site. Change it on all of them together. */

export const WRITE_EVERY_MINUTES = 20;
/** One minute under the gap, so a scheduled run is not turned away by a few seconds of start-up delay. */
export const WRITE_EVERY_MS = (WRITE_EVERY_MINUTES - 1) * 60_000;
export const WRITE_TURNS_PER_HOUR = 3;
export const WRITE_WINDOW_MS = 60 * 60_000;
export type WritingJob = "rewrite" | "retitle" | "briefing" | "intel";

/* The times live in a row of their own, so no job's state save, pause or resume can reset them. */
const rowKey = (job: WritingJob) => `write-clock:${job}`;
type ClockValue = { lastWriteAt?: string; turns?: string[] };

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function readClock(db: any, table: string, job: WritingJob): Promise<ClockValue | undefined> {
  const { data, error } = await db.from(table).select("value").eq("key", rowKey(job)).maybeSingle();
  if (error) throw new Error(`Writing clock read failed: ${error.message}`);
  return (data?.value ?? undefined) as ClockValue | undefined;
}

/** Recent turn times. An old row has only lastWriteAt: that is one turn. */
function recentTurns(value: ClockValue | undefined, now: number): number[] {
  const stored = [...(Array.isArray(value?.turns) ? value.turns : []), ...(value?.lastWriteAt ? [value.lastWriteAt] : [])];
  const times = stored.map((at) => Date.parse(String(at))).filter((at) => Number.isFinite(at));
  return [...new Set(times)].filter((at) => now - at < WRITE_WINDOW_MS).sort((a, b) => a - b);
}

/** When the next turn is allowed, or null when one is allowed now. Both the gap and the rolling count must have room. */
function nextTurn(turns: number[], now: number): string | null {
  if (!turns.length) return null;
  const gapAt = turns[turns.length - 1]! + WRITE_EVERY_MS;
  const countAt = turns.length >= WRITE_TURNS_PER_HOUR ? turns[turns.length - WRITE_TURNS_PER_HOUR]! + WRITE_WINDOW_MS : 0;
  const next = Math.max(gapAt, countAt);
  return now < next ? new Date(next).toISOString() : null;
}

/** When `job` may write again, or null when it may write now. Throws when it cannot be read: no clock, no writing. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function writeWait(db: any, table: string, job: WritingJob, now = Date.now()): Promise<string | null> {
  return nextTurn(recentTurns(await readClock(db, table, job), now), now);
}

/** Takes one turn. Call it right before a run's first AI call: it is saved first, so a call that fails, or a host
    that ends the run, still uses that turn. False when the gap or rolling-hour limit leaves no room. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function takeWriteTurn(db: any, table: string, job: WritingJob, now = Date.now()): Promise<boolean> {
  const value = await readClock(db, table, job), turns = recentTurns(value, now);
  if (nextTurn(turns, now)) return false;
  const at = new Date(now).toISOString();
  const next = [...turns, now].map((time) => new Date(time).toISOString());
  const { error } = await db.from(table).upsert({ key: rowKey(job), value: { lastWriteAt: at, turns: next }, updated_at: at });
  if (error) throw new Error(`Writing clock save failed: ${error.message}`);
  return true;
}

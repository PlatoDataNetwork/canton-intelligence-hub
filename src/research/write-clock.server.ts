/* The one rule for how often this site may write with AI: each writing job (articles, headline repair, briefings,
   intel) at most once every 30 minutes, whoever starts it: a schedule, a resume or a request by hand.
   This file is the same on every site. Change it on all of them together. */

export const WRITE_EVERY_MINUTES = 30;
/** One minute under the half hour, so a run that fires on the half hour is not turned away by a few seconds of start-up delay. */
export const WRITE_EVERY_MS = (WRITE_EVERY_MINUTES - 1) * 60_000;
export type WritingJob = "rewrite" | "retitle" | "briefing" | "intel";

/* The time lives in a row of its own, so no job's state save, pause or resume can reset it. */
const rowKey = (job: WritingJob) => `write-clock:${job}`;

/** When `job` may write again, or null when it may write now. Throws when it cannot be read: no clock, no writing. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function writeWait(db: any, table: string, job: WritingJob, now = Date.now()): Promise<string | null> {
  const { data, error } = await db.from(table).select("value").eq("key", rowKey(job)).maybeSingle();
  if (error) throw new Error(`Writing clock read failed: ${error.message}`);
  const last = Date.parse(String((data?.value as { lastWriteAt?: string } | undefined)?.lastWriteAt ?? ""));
  return now - last < WRITE_EVERY_MS ? new Date(last + WRITE_EVERY_MS).toISOString() : null;
}

/** Takes this half hour's turn. Call it right before a run's first AI call: it is saved first, so a call that fails, or a
    host that ends the run, still waits for the next half hour. False when the turn is already taken. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function takeWriteTurn(db: any, table: string, job: WritingJob, now = Date.now()): Promise<boolean> {
  if (await writeWait(db, table, job, now)) return false;
  const at = new Date(now).toISOString();
  const { error } = await db.from(table).upsert({ key: rowKey(job), value: { lastWriteAt: at }, updated_at: at });
  if (error) throw new Error(`Writing clock save failed: ${error.message}`);
  return true;
}

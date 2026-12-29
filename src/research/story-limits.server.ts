/* How many stories the AI may write, counted across every job that writes them.
   Each job keeps its own 24-hour list in its own feed_sync_state row (one writer per row, so no list is ever
   overwritten by another job) and the limits are checked against all of the lists together. */
import { GATE_CONFIG } from "@/site/story-gate-site";
import { DAILY_MAX, DAILY_MAX_PER_HOST, pickStories, type Candidate } from "./story-gate";

/** Spreads the day's stories: at most this many in any rolling hour. */
export const HOURLY_MAX = 5;
/** Our own briefings count towards the hour and the day; the publisher limit is for the sources we write about. */
export const OWN_HOST = "canton.w3ai.io";

/** `pending`: reserved for an AI call that has not finished yet. */
export type Written = { at: string; url: string; host: string; title: string; pending?: boolean };
export type WriterKey = "intel-process" | "rewrite" | "briefing";
const WRITERS: WriterKey[] = ["intel-process", "rewrite", "briefing"];
const HOUR_MS = 3_600_000, DAY_MS = 24 * HOUR_MS;

const lastDay = (list: unknown): Written[] => (Array.isArray(list) ? (list as Written[]) : []).filter((w) => Date.now() - Date.parse(w.at) < DAY_MS);
const lastHour = (list: Written[]) => list.filter((w) => Date.now() - Date.parse(w.at) < HOUR_MS).length;

/** The network's own official hosts (and our briefings) are exempt from the per-publisher limit, and from that limit only. */
export const publisherLimited = (host: string) => host !== OWN_HOST && !GATE_CONFIG.officialHosts.test(host);

/** Stories that may still be written now. */
export const roomNow = (today: Written[]) => Math.max(0, Math.min(HOURLY_MAX - lastHour(today), DAILY_MAX - today.length));

/** The shared picker with this site's exemption: an exempt host is counted under a key of its own per story, so the
    picker's per-publisher limit never holds it back while the day's limit and the one-per-event rule still do. */
export function pickWithinLimits(candidates: Candidate[], today: { host: string; title: string }[], limit: number): Candidate[] {
  const keyed = (host: string, n: string) => (publisherLimited(host) ? host : `${host}#${n}`);
  const byUrl = new Map(candidates.map((c) => [c.url, c]));
  return pickStories(candidates.map((c, i) => ({ ...c, host: keyed(c.host, `c${i}`) })), today.map((t, i) => ({ ...t, host: keyed(t.host, `t${i}`) })), limit)
    .map((c) => byUrl.get(c.url)!);
}

/** Everything the writing jobs under these limits wrote or are writing, without `except`'s own list. Throws when it
    cannot be read. The Crypto Briefings job reads it to avoid a page or event, but is never counted in it. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function writtenLastDay(db: any, except?: WriterKey): Promise<Written[]> {
  const { data, error } = await db.from("feed_sync_state").select("written:value->written").in("key", WRITERS.filter((k) => k !== except));
  if (error) throw new Error(`Story count read failed: ${error.message}`);
  return ((data ?? []) as { written: unknown }[]).flatMap((r) => lastDay(r.written));
}

type Result = { error?: { message: string } | null };
/** `persist` must save the job's state row with the given list; `stored` is the list that row held when the run started. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function storyTally(db: any, key: WriterKey, stored: unknown, persist: (written: Written[]) => PromiseLike<Result>) {
  // A reservation still in this job's own list belongs to a run that never finished.
  let own = lastDay(stored).filter((w) => !w.pending);
  let queue: Promise<void> = Promise.resolve();
  const save = () => (queue = queue.catch(() => {}).then(async () => {
    const { error } = await persist(own);
    if (error) throw new Error(`Story count save failed: ${error.message}`);
  }));
  const drop = (url: string) => { own = own.filter((w) => w.url !== url); };

  /** Everything written in the last 24 hours, by any job. Throws when it cannot be read: no count, no writing. */
  const today = async (): Promise<Written[]> => { const others = await writtenLastDay(db, key); return [...own, ...others]; };

  return {
    today,
    list: () => own,
    /** Takes a place before the AI call. Jobs that start together each see the other's reservation, so neither can
        push the total over a limit; the one that would gives its place back and waits for its next run. */
    async reserve(story: Omit<Written, "at" | "pending">, opts: { ignoreLimits?: boolean } = {}) {
      own = [...own, { ...story, at: new Date().toISOString(), pending: true }];
      await save();
      if (opts.ignoreLimits) return true;
      const all = await today();
      const publisher = publisherLimited(story.host) ? all.filter((w) => w.host === story.host).length : 0;
      if (lastHour(all) <= HOURLY_MAX && all.length <= DAILY_MAX && publisher <= DAILY_MAX_PER_HOST) return true;
      drop(story.url);
      await save();
      return false;
    },
    /** The story is saved: it counts from now on, even if the run is cut short after this. */
    async confirm(story: Omit<Written, "at" | "pending">) {
      drop(story.url);
      own = [...own, { ...story, at: new Date().toISOString() }];
      await save();
    },
    /** Nothing was written; the caller's own closing save stores the shorter list. */
    release: drop,
  };
}

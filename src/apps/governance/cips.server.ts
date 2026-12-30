import saved from "./cips-snapshot.json";
import { CIP_INDEX, parseCips, type Cip, type CipList } from "./cips";

const TTL = 60 * 60_000, RETRY = 5 * 60_000;
let kept: CipList = { cips: saved.cips as Cip[], readAt: saved.readAt, stale: true };
let due = 0;
let pending: Promise<CipList> | null = null;

/** The official CIP list: one fixed public file, read at most hourly. When it can't be read, the last good copy keeps its own date. */
export function readCips(fetcher: typeof fetch = fetch, now = Date.now()): Promise<CipList> {
  if (now < due) return Promise.resolve(kept);
  pending ??= (async () => {
    try {
      const r = await fetcher(CIP_INDEX, { signal: AbortSignal.timeout(8000) });
      const cips = r.ok ? parseCips(await r.text()) : [];
      // A page that lost most of its rows is a broken read, not a shorter list.
      if (cips.length < kept.cips.length * 0.8) throw new Error("unreadable list");
      kept = { cips, readAt: new Date(now).toISOString(), stale: false };
      due = now + TTL;
    } catch {
      kept = { ...kept, stale: true };
      due = now + RETRY;
    }
    return kept;
  })().finally(() => { pending = null; });
  return pending;
}

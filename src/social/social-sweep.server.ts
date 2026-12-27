/**
 * The rotating directory sweep: reads ONE registry company's X timeline per tick, under a hard
 * daily cap, and accumulates the result so the Social Pulse post stream fills over time.
 *
 * Why a rotation and not a full read: X bills per post returned and per account looked up, so
 * reading all 452 directory accounts at once costs roughly $27 a sweep at this depth. The cap in
 * sweep-plan.ts is the approved budget (~$1.50/day). Read that file before changing anything here.
 */
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { readPublicAccount } from "@/xdata/x-data.server";
import { SWEEP_SKIP_HANDLES, xHandle } from "./social-pulse";
import {
  DAILY_CAP, POSTS_PER_ACCOUNT, advance, daysToCover, dueNow, emptySweep, estimatedSpend,
  mergeAccount, nextHandle, noteError, prune, rollDay, type SweepState,
} from "./sweep-plan";

const db = supabaseAdmin as any;
export const SWEEP_KEY = "social_posts_sweep";

/** Every X handle the registry publishes, in a stable order so the rotation is predictable. */
export async function registryHandles(): Promise<string[]> {
  const { default: registry } = await import("../../public/canton/data/registry.json");
  const seen = new Set<string>();
  for (const p of (registry as any).projects ?? []) {
    for (const l of p.links ?? []) {
      if (l?.type !== "x") continue;
      const h = xHandle(l.url);
      if (h) seen.add(h);
    }
  }
  return [...seen].sort();
}

export async function loadSweep(): Promise<SweepState> {
  const { data } = await db.from("feed_sync_state").select("value").eq("key", SWEEP_KEY).maybeSingle();
  const v = data?.value as Partial<SweepState> | undefined;
  return v && typeof v === "object" ? { ...emptySweep(), ...v } : emptySweep();
}

async function saveSweep(state: SweepState) {
  await db.from("feed_sync_state").upsert({ key: SWEEP_KEY, value: state, updated_at: new Date().toISOString() });
}

export type SweepReport = {
  read: string | null; posts?: number; error?: string; skipped?: string;
  readToday: number; cap: number; covered: number; handles: number;
  daysToFullCoverage: number; estimatedSpendUsd: number; totalReads: number;
};

/**
 * One tick. Reads at most one account, so a scheduler that fires often cannot overspend — the
 * cap and the gap decide, not the caller.
 */
export async function runSocialSweep(now = Date.now()): Promise<SweepReport> {
  const handles = await registryHandles();
  let state = prune(rollDay(await loadSweep(), now), handles);
  const summary = (extra: Partial<SweepReport>): SweepReport => ({
    read: null, readToday: state.readToday, cap: DAILY_CAP,
    covered: Object.keys(state.accounts).length, handles: handles.length,
    daysToFullCoverage: daysToCover(Math.max(0, handles.length - Object.keys(state.accounts).length)),
    estimatedSpendUsd: Number(estimatedSpend(state.totalReads).toFixed(2)),
    totalReads: state.totalReads, ...extra,
  });

  if (!dueNow(state, now)) {
    await saveSweep(state);
    return summary({ skipped: state.readToday >= DAILY_CAP ? "daily cap reached" : "too soon since the last read" });
  }
  const handle = nextHandle(handles, state, SWEEP_SKIP_HANDLES);
  if (!handle) { await saveSweep(state); return summary({ skipped: "no handle to read" }); }

  const account = await readPublicAccount(handle, POSTS_PER_ACCOUNT);
  // The cursor and the day's count advance either way: a failing handle must not be retried
  // forever at the head of the rotation, and a failed read can still have been billed.
  state = advance(state, now);
  state = account.error
    ? noteError(state, handle, account.error)
    : mergeAccount(state, {
        handle: account.handle, name: account.name, avatar: account.avatar,
        followers: account.followers, postCount: account.postCount,
        fetchedAt: account.fetchedAt, posts: account.posts ?? [],
      });
  await saveSweep(state);
  return summary(account.error
    ? { read: handle, error: account.error }
    : { read: account.handle, posts: account.posts?.length ?? 0 });
}

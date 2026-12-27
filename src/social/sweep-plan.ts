/**
 * Rotating X sweep: the plan, with no I/O in it.
 *
 * Reading a directory company's timeline is METERED — X bills per post returned and per account
 * looked up. Reading all 452 accounts at the depth we read our own would cost roughly $117 a sweep,
 * so this reads a few accounts per day on a rotation and lets the record fill over time.
 *
 * DAILY_CAP and POSTS_PER_ACCOUNT are the budget. They are load-bearing: together they fix the
 * monthly spend at roughly DAILY_CAP * (USD_PER_ACCOUNT + POSTS_PER_ACCOUNT * USD_PER_POST) * 30.
 * Do not raise either to make the page fill faster — that is spending the user's money. If the
 * record needs to fill faster, say so and let them decide.
 */
import type { XPost } from "@/xdata/x-data";

/** Accounts read per UTC day. 25 * $0.06 = ~$1.50/day, ~$45/month — the approved budget. */
export const DAILY_CAP = 25;
/** Posts requested per account. Every extra post is billed on every account, every sweep. */
export const POSTS_PER_ACCOUNT = 10;
/** Spread the day's reads instead of firing them in one burst, which would trip the 15-minute window. */
export const MIN_GAP_MS = 55 * 60_000;
/** Posts we keep per account once read, so the stored record cannot grow without bound. */
export const KEEP_PER_ACCOUNT = 10;

/* X pay-per-use rates, Feb 2026 onward. Estimates for reporting only — confirm against the
   developer portal's billing page before trusting a projection. */
export const USD_PER_POST = 0.005;
export const USD_PER_ACCOUNT = 0.01;

export type SweptAccount = {
  handle: string; name?: string | undefined; avatar?: string | undefined;
  followers?: number | undefined; postCount?: number | undefined;
  fetchedAt: string; posts: XPost[];
};

export type SweepState = {
  cursor: number;
  /** UTC date of the counter below, so the cap resets at midnight UTC. */
  day: string;
  readToday: number;
  lastReadAt: number;
  accounts: Record<string, SweptAccount>;
  errors: Record<string, string>;
  /** Running total since the sweep began, for honest reporting on the page. */
  totalReads: number;
};

export const emptySweep = (): SweepState =>
  ({ cursor: 0, day: "", readToday: 0, lastReadAt: 0, accounts: {}, errors: {}, totalReads: 0 });

export const utcDay = (now: number) => new Date(now).toISOString().slice(0, 10);

/** Resets the day's allowance at midnight UTC. Never carries an unused allowance forward. */
export function rollDay(state: SweepState, now: number): SweepState {
  const day = utcDay(now);
  return state.day === day ? state : { ...state, day, readToday: 0 };
}

/** True when another account may be read: under the daily cap, and far enough from the last read. */
export function dueNow(state: SweepState, now: number): boolean {
  if (state.readToday >= DAILY_CAP) return false;
  return now - (state.lastReadAt || 0) >= MIN_GAP_MS;
}

/**
 * The next handle on the rotation. Owned accounts are skipped: they are already read in full by
 * the X Data bundle, so paying to read them again here would buy nothing.
 */
export function nextHandle(handles: string[], state: SweepState, skip: ReadonlySet<string>): string | null {
  const list = handles.filter((h) => !skip.has(h.toLowerCase()));
  if (!list.length) return null;
  return list[((state.cursor % list.length) + list.length) % list.length] ?? null;
}

export function advance(state: SweepState, now: number): SweepState {
  return { ...state, cursor: state.cursor + 1, readToday: state.readToday + 1, lastReadAt: now, totalReads: state.totalReads + 1 };
}

/** Stores an account's newest posts, keeping at most KEEP_PER_ACCOUNT and clearing any past error. */
export function mergeAccount(state: SweepState, account: SweptAccount): SweepState {
  const key = account.handle.toLowerCase();
  const posts = [...account.posts]
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
    .slice(0, KEEP_PER_ACCOUNT);
  const errors = { ...state.errors };
  delete errors[key];
  return { ...state, errors, accounts: { ...state.accounts, [key]: { ...account, posts } } };
}

export function noteError(state: SweepState, handle: string, message: string): SweepState {
  return { ...state, errors: { ...state.errors, [handle.toLowerCase()]: message } };
}

/** Drops accounts the registry no longer lists, so a removed company stops being served. */
export function prune(state: SweepState, handles: string[]): SweepState {
  const live = new Set(handles.map((h) => h.toLowerCase()));
  const accounts: Record<string, SweptAccount> = {};
  for (const [k, v] of Object.entries(state.accounts)) if (live.has(k)) accounts[k] = v;
  const errors: Record<string, string> = {};
  for (const [k, v] of Object.entries(state.errors)) if (live.has(k)) errors[k] = v;
  return { ...state, accounts, errors };
}

/** Everything swept, newest first, ready to merge into the page's post stream. */
export function sweptPosts(state: SweepState): Array<{ handle: string; post: XPost }> {
  return Object.values(state.accounts)
    .flatMap((a) => a.posts.map((post) => ({ handle: a.handle, post })))
    .sort((x, y) => Date.parse(y.post.createdAt) - Date.parse(x.post.createdAt));
}

/** What the reads so far have cost, at the published pay-per-use rates. */
export function estimatedSpend(accountsRead: number, postsPerAccount = POSTS_PER_ACCOUNT): number {
  return accountsRead * (USD_PER_ACCOUNT + postsPerAccount * USD_PER_POST);
}

/** Days until every handle has been read once at the current cap. */
export function daysToCover(handles: number): number {
  return Math.ceil(handles / DAILY_CAP);
}

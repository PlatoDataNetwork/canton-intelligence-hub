/**
 * Reads @CantonSignals from X with its own OAuth 2.0 sign-in and keeps the full post record in
 * feed_sync_state (no other table fits and no migration is needed):
 *   x_cs_meta      profile, daily audience, back-fill cursor, run times, pause reason
 *   x_cs_ledger    post/profile reads claimed today and back-fill reads in total (compare-and-set)
 *   x_cs_lock      single-flight lock for runs
 *   x_cs_summary   stored-post count and the daily series, rebuilt after each run
 *   x_posts:cantonsignals:<YYYY-MM-DD>   posts, seven UTC days per row
 * Limits and prices are in x-history.ts. No other account is read here.
 */
import { supabaseStateStore, type StateStore } from "@/lib/server/state-store";
import {
  API_NEWEST, AUTO_EVERY_MS, BACKFILL_CAP, CHUNK_PREFIX, DAILY_POST_CAP, FORCED_EVERY_MS, HANDLE, PAGE_SIZE, PRIVATE_AGE_MS,
  applySpend, available, chunkKey, compareIds, dailySeries, mergePost, newestFirst, parsePosts, parseProfile, rollLedger, rotationBudget, rotationPick,
  snowflakeMs, stopReason, utcDay,
  type Ledger, type Spend, type XAudienceDay, type XDaily, type XDataView, type XHistoryPost, type XPostsPage, type XProfile, type XRefreshOutcome,
} from "./x-history";

export const META = "x_cs_meta", LEDGER = "x_cs_ledger", LOCK = "x_cs_lock", SUMMARY = "x_cs_summary";
const API = "https://api.x.com";
const LOCK_MS = 60_000;
/** A run stops starting new X reads this long before its own deadline, so what it read is always saved. */
const SAVE_MARGIN_MS = 4_000;

export type Meta = {
  profile: XProfile | null; audience: XAudienceDay[];
  backfill: { next: string | null; done: boolean; read: number; oldestAt: string | null };
  newestId: string | null;
  lastRunAt: string | null; lastSuccessAt: string | null; lastForcedAt: string | null;
  stopped: { reason: string; until: string } | null; notes: string[];
};
type Summary = { storedPosts: number; daily: XDaily[]; updatedAt: string };
const emptyMeta = (): Meta => ({ profile: null, audience: [], backfill: { next: null, done: false, read: 0, oldestAt: null }, newestId: null, lastRunAt: null, lastSuccessAt: null, lastForcedAt: null, stopped: null, notes: [] });

export type StepDeps = { store: StateStore; fetch: typeof fetch; bearer: () => Promise<string>; now: () => number };
async function defaults(): Promise<StepDeps> {
  const { xBearer } = await import("@/research/x-oauth2.server");
  return { store: supabaseStateStore(), fetch: (...a) => fetch(...a), bearer: () => xBearer(HANDLE), now: Date.now };
}
const withDeps = async (d?: Partial<StepDeps>): Promise<StepDeps> => ({ ...(d?.store && d.fetch && d.bearer ? ({ now: Date.now } as StepDeps) : await defaults()), ...d });

async function getMeta(store: StateStore): Promise<Meta> {
  const row = await store.get<Partial<Meta>>(META);
  const v = row?.value ?? {};
  return { ...emptyMeta(), ...v, backfill: { ...emptyMeta().backfill, ...(v.backfill ?? {}) }, audience: Array.isArray(v.audience) ? v.audience : [], notes: Array.isArray(v.notes) ? v.notes : [] };
}

/** Claims up to `want` reads in the ledger BEFORE the call. Compare-and-set, so parallel runs can never claim past a cap. */
export async function claim(store: StateStore, kind: Spend, want: number, now: number): Promise<number> {
  for (let i = 0; i < 6; i++) {
    const row = await store.get<Partial<Ledger>>(LEDGER);
    const l = rollLedger(row?.value, now);
    const grant = Math.min(want, available(l, kind));
    if (grant <= 0) return 0;
    if (await store.cas(LEDGER, applySpend(l, kind, grant), row?.updatedAt ?? null)) return grant;
  }
  return 0;
}
/** Gives back reads that were claimed but not returned by X. */
async function release(store: StateStore, kind: Spend, n: number, now: number) {
  if (n <= 0) return;
  for (let i = 0; i < 6; i++) {
    const row = await store.get<Partial<Ledger>>(LEDGER);
    const l = rollLedger(row?.value, now);
    if (await store.cas(LEDGER, applySpend(l, kind, -n), row?.updatedAt ?? null)) return;
  }
}

const POST_FIELDS = (priv: boolean) => new URLSearchParams({
  "tweet.fields": ["created_at", "public_metrics", "referenced_tweets", "conversation_id", "lang", "entities", "note_tweet", "attachments", ...(priv ? ["non_public_metrics", "organic_metrics"] : [])].join(","),
  expansions: "attachments.media_keys",
  "media.fields": ["type", "duration_ms", "public_metrics", ...(priv ? ["non_public_metrics", "organic_metrics"] : [])].join(","),
}).toString();
const USER_FIELDS = "created_at,description,profile_image_url,public_metrics,verified,verified_type,username,name";

type XReply = { ok: boolean; status: number; json: any; text: string; reset: number | null };

export type StepReport = { ran: boolean; skipped?: string; read: number; profile: boolean; backfillDone: boolean; stopped?: string; error?: string; notes?: string[] };

/**
 * One bounded run: profile, then either the next back-fill pages or new posts plus a rotation of
 * metric updates. Safe to call from every page view and from the feed sync: the due check, the lock
 * and the ledger decide whether anything is read, not the caller.
 */
export async function runXStep(opts: { force?: boolean; budgetMs?: number } = {}, d0?: Partial<StepDeps>): Promise<StepReport> {
  const d = await withDeps(d0);
  const start = d.now(), deadline = start + (opts.budgetMs ?? 20_000);
  const report: StepReport = { ran: false, read: 0, profile: false, backfillDone: false };
  let meta: Meta;
  try { meta = await getMeta(d.store); } catch { return { ...report, error: "X Data storage could not be read" }; }
  report.backfillDone = meta.backfill.done;
  const ms = (iso: string | null) => (iso ? Date.parse(iso) : 0);
  if (meta.stopped && ms(meta.stopped.until) > start) return { ...report, skipped: `paused: ${meta.stopped.reason}` };
  if (opts.force && start - ms(meta.lastForcedAt) < FORCED_EVERY_MS) return { ...report, skipped: "a refresh ran less than 5 minutes ago" };
  if (!opts.force && meta.backfill.done && start - ms(meta.lastRunAt) < AUTO_EVERY_MS) return { ...report, skipped: "refreshed less than 30 minutes ago" };

  // Single flight: one run at a time, across every visitor and scheduler.
  let lockAt: string | null;
  try {
    const lock = await d.store.get<{ until: number }>(LOCK);
    if (lock && Number(lock.value?.until) > start) return { ...report, skipped: "another run is in progress" };
    lockAt = await d.store.cas(LOCK, { until: start + LOCK_MS }, lock?.updatedAt ?? null);
  } catch { return { ...report, error: "X Data storage could not be read" }; }
  if (!lockAt) return { ...report, skipped: "another run is in progress" };
  report.ran = true;

  const nowIso = () => new Date(d.now()).toISOString();
  const timeLeft = () => deadline - d.now() - SAVE_MARGIN_MS;
  meta.lastRunAt = nowIso(); if (opts.force) meta.lastForcedAt = meta.lastRunAt;
  meta.stopped = null;
  const notes = new Set<string>();
  const saveMeta = async () => { meta.notes = [...notes]; await d.store.put(META, meta); };

  let token: string;
  try { token = await d.bearer(); }
  catch (e) {
    const msg = e instanceof Error && /storage could not be read/.test(e.message) ? "The @CantonSignals sign-in could not be read; nothing was changed and the last good data is shown." : "@CantonSignals is not signed in to X, so nothing new was read.";
    notes.add(msg); await saveMeta().catch(() => {}); await d.store.put(LOCK, { until: 0 }).catch(() => {});
    return { ...report, error: msg, notes: [...notes] };
  }
  const call = async (path: string): Promise<XReply> => {
    const r = await d.fetch(API + path, { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(Math.max(2_000, Math.min(15_000, deadline - d.now()))) });
    const text = await r.text();
    let json: any = null; try { json = JSON.parse(text); } catch { /* not JSON */ }
    const reset = Number(r.headers.get("x-rate-limit-reset"));
    return { ok: r.ok, status: r.status, json, text, reset: Number.isFinite(reset) && reset > 0 ? reset * 1000 : null };
  };
  /** True when the reply means "stop reading": the run pauses and keeps the last good data. */
  const stopOn = (r: XReply) => {
    const reason = r.ok && !r.json?.errors ? null : stopReason(r.status, r.text);
    if (!reason) return false;
    const until = r.status === 429 ? (r.reset && r.reset > d.now() ? r.reset : d.now() + 15 * 60_000) : d.now() + 6 * 3_600_000;
    meta.stopped = { reason, until: new Date(until).toISOString() };
    report.stopped = reason;
    return true;
  };

  // Stored posts are read lazily and written back per page, so a run cut off by the host loses at most one page.
  const chunks = new Map<string, Map<string, XHistoryPost>>();
  const chunkOf = async (key: string) => {
    let c = chunks.get(key);
    if (!c) { const row = await d.store.get<XHistoryPost[]>(key); c = new Map((row?.value ?? []).map((p) => [p.id, p])); chunks.set(key, c); }
    return c;
  };
  const save = async (posts: XHistoryPost[]) => {
    const touched = new Set<string>();
    for (const p of posts) {
      const key = chunkKey(p.createdAt), c = await chunkOf(key);
      c.set(p.id, mergePost(c.get(p.id), p)); touched.add(key);
      if (!meta.newestId || compareIds(p.id, meta.newestId) > 0) meta.newestId = p.id;
    }
    for (const key of touched) await d.store.put(key, [...chunks.get(key)!.values()].sort(newestFirst));
  };
  /** One paid read of posts: claims first, retries without private metrics when X refuses them, gives back what was not returned. */
  const readPosts = async (kind: Spend, want: number, path: (priv: boolean, n: number) => string, priv: boolean) => {
    const granted = await claim(d.store, kind, want, d.now());
    if (!granted) return { posts: null as XHistoryPost[] | null, next: null as string | null, capped: true };
    const n = Math.max(5, granted);
    let r = await call(path(priv, n));
    if (stopOn(r)) { await release(d.store, kind, granted, d.now()); return { posts: null, next: null, capped: false }; }
    if (priv && (!r.ok || (!r.json?.data && r.json?.errors))) {
      notes.add("X did not return private metrics (link clicks, profile clicks) for one read; public metrics were kept and earlier private values were not overwritten.");
      r = await call(path(false, n)); priv = false;
      if (stopOn(r)) { await release(d.store, kind, granted, d.now()); return { posts: null, next: null, capped: false }; }
    }
    if (!r.ok) { notes.add(`X refused a read (${r.status}); the last good data is kept.`); await release(d.store, kind, granted, d.now()); return { posts: null, next: null, capped: false }; }
    const posts = parsePosts(r.json, nowIso(), priv);
    await release(d.store, kind, granted - posts.length, d.now());
    report.read += posts.length;
    await save(posts);
    return { posts, next: (r.json?.meta?.next_token as string | undefined) ?? null, capped: granted < want };
  };

  try {
    // Profile: needed for the account id; refreshed with each refresh, one audience figure kept per UTC day.
    const profileAge = d.now() - ms(meta.profile?.fetchedAt ?? null);
    if (!meta.profile || profileAge >= AUTO_EVERY_MS || (opts.force && profileAge >= FORCED_EVERY_MS)) {
      if (await claim(d.store, "user", 1, d.now())) {
        const r = await call(`/2/users/me?user.fields=${USER_FIELDS}`);
        if (!stopOn(r)) {
          const p = r.ok ? parseProfile(r.json, nowIso()) : null;
          if (p) {
            if (p.handle.toLowerCase() !== HANDLE.toLowerCase()) throw new Error("The stored X sign-in is not @CantonSignals.");
            meta.profile = p; report.profile = true;
            const day = utcDay(d.now());
            const today: XAudienceDay = { day, followers: p.followers, following: p.following, posts: p.postCount, listed: p.listed };
            meta.audience = [...meta.audience.filter((a) => a.day !== day), today].sort((a, b) => a.day.localeCompare(b.day));
          } else if (!r.ok) notes.add(`X refused the profile read (${r.status}); the last profile is kept.`);
        }
      }
    }
    const id = meta.profile?.id;
    if (id && !meta.stopped) {
      if (!meta.backfill.done) {
        // One-time back-fill, newest to oldest, resuming from the saved cursor.
        while (timeLeft() > 0 && !meta.stopped) {
          const priv = !meta.backfill.oldestAt || d.now() - Date.parse(meta.backfill.oldestAt) < PRIVATE_AGE_MS;
          const cursor = meta.backfill.next;
          const res = await readPosts("backfill", PAGE_SIZE, (pv, n) => `/2/users/${id}/tweets?max_results=${n}&${POST_FIELDS(pv)}${cursor ? `&pagination_token=${encodeURIComponent(cursor)}` : ""}`, priv);
          if (!res.posts) { if (res.capped) { meta.backfill.done = true; notes.add(`The history back-fill stopped at its ${BACKFILL_CAP.toLocaleString("en-US")}-post limit.`); } break; }
          meta.backfill.read += res.posts.length;
          const oldest = res.posts.map((p) => p.createdAt).sort()[0];
          if (oldest && (!meta.backfill.oldestAt || oldest < meta.backfill.oldestAt)) meta.backfill.oldestAt = oldest;
          meta.backfill.next = res.next;
          if (!res.next) meta.backfill.done = true;
          await saveMeta();
          if (meta.backfill.done) break;
        }
      } else {
        // New posts since the newest stored one.
        let next: string | null = null;
        const since = meta.newestId;
        while (timeLeft() > 0 && !meta.stopped && since) {
          const tokenNow = next;
          const res = await readPosts("daily", PAGE_SIZE, (pv, n) => `/2/users/${id}/tweets?max_results=${n}&since_id=${since}&${POST_FIELDS(pv)}${tokenNow ? `&pagination_token=${encodeURIComponent(tokenNow)}` : ""}`, true);
          if (!res.posts) break;
          next = res.next; if (!next) break; // later pages keep the same since_id
        }
        // Rotation: metric updates of older posts, young (private metrics) first, then older.
        if (timeLeft() > 0 && !meta.stopped) {
          const ledger = rollLedger((await d.store.get<Partial<Ledger>>(LEDGER))?.value, d.now());
          const budget = rotationBudget(ledger, d.now());
          if (budget > 0) {
            const all = await allPosts(d.store);
            const pick = rotationPick(all, d.now(), budget);
            for (const [ids, priv] of [[pick.young, true], [pick.old, false]] as const) {
              if (!ids.length || timeLeft() <= 0 || meta.stopped) continue;
              await readPosts("daily", ids.length, (pv) => `/2/tweets?ids=${ids.join(",")}&${POST_FIELDS(pv)}`, priv);
            }
          }
        }
      }
    }
    if (!meta.stopped) meta.lastSuccessAt = nowIso();
    report.backfillDone = meta.backfill.done;
    await saveMeta();
    await rebuildSummary(d.store, d.now());
  } catch (e) {
    report.error = e instanceof Error ? e.message.replace(/[A-Za-z0-9_-]{30,}/g, "[redacted]") : "X Data run failed";
    notes.add("The last run did not finish; the last good data is shown.");
    await saveMeta().catch(() => {});
  } finally {
    await d.store.put(LOCK, { until: 0 }).catch(() => {});
  }
  const stoppedNow = meta.stopped as Meta["stopped"];
  if (stoppedNow) report.stopped = stoppedNow.reason;
  report.notes = [...notes];
  return report;
}

async function allChunks(store: StateStore) {
  const rows: Array<{ key: string; value: XHistoryPost[] }> = [];
  for (let offset = 0; ; offset += 50) {
    const page = await store.range<XHistoryPost[]>(CHUNK_PREFIX, { desc: true, limit: 50, offset });
    rows.push(...page);
    if (page.length < 50) return rows;
  }
}
async function allPosts(store: StateStore): Promise<XHistoryPost[]> {
  return (await allChunks(store)).flatMap((r) => (Array.isArray(r.value) ? r.value : [])).sort(newestFirst);
}
async function rebuildSummary(store: StateStore, now: number) {
  const posts = await allPosts(store);
  const s: Summary = { storedPosts: posts.length, daily: dailySeries(posts), updatedAt: new Date(now).toISOString() };
  await store.put(SUMMARY, s);
}

/** The light public read: account, status, audience and daily series, and the newest posts. */
export async function readXView(d0?: Partial<StepDeps>): Promise<XDataView> {
  const d = await withDeps(d0);
  const [meta, summaryRow, ledgerRow] = await Promise.all([getMeta(d.store), d.store.get<Summary>(SUMMARY), d.store.get<Partial<Ledger>>(LEDGER)]);
  const page = await readXPosts(null, API_NEWEST, d);
  const ledger = rollLedger(ledgerRow?.value, d.now());
  const summary = summaryRow?.value;
  return {
    generatedAt: meta.lastSuccessAt ?? meta.lastRunAt ?? new Date(d.now()).toISOString(), handle: HANDLE,
    account: meta.profile, audience: meta.audience, daily: summary?.daily ?? [],
    posts: page.posts, nextBefore: page.nextBefore,
    status: {
      storedPosts: summary?.storedPosts ?? page.posts.length, accountPosts: meta.profile?.postCount ?? null,
      backfillDone: meta.backfill.done, backfillRead: meta.backfill.read, backfillCap: BACKFILL_CAP,
      readToday: ledger.reads, dailyCap: DAILY_POST_CAP, day: ledger.day,
      lastRunAt: meta.lastRunAt, lastSuccessAt: meta.lastSuccessAt,
      stopped: meta.stopped && Date.parse(meta.stopped.until) > d.now() ? meta.stopped : null,
      notes: meta.notes,
    },
  };
}

/** Stored posts older than `before` (a post id), newest first. */
export async function readXPosts(before: string | null, limit: number, d0?: Partial<StepDeps>): Promise<XPostsPage> {
  const d = await withDeps(d0);
  const at = before ? snowflakeMs(before) : null;
  const upTo = at === null ? null : chunkKey(at);
  const out: XHistoryPost[] = [];
  let more = false;
  for (let offset = 0; ; offset += 4) {
    const rows = await d.store.range<XHistoryPost[]>(CHUNK_PREFIX, { desc: true, limit: 4, offset, ...(upTo ? { upTo } : {}) });
    for (const r of rows) for (const p of r.value ?? []) if (!before || compareIds(p.id, before) < 0) out.push(p);
    if (out.length > limit) { more = true; break; }
    if (rows.length < 4) break;
  }
  out.sort(newestFirst);
  const posts = out.slice(0, limit);
  const summary = (await d.store.get<Summary>(SUMMARY))?.value;
  return { posts, nextBefore: more && posts.length ? posts[posts.length - 1]!.id : null, total: summary?.storedPosts ?? posts.length };
}

/** Starts a bounded run after the caller has its answer; the run decides for itself whether it is due. */
export async function kickXStep(): Promise<void> {
  const { runInBackground } = await import("@/lib/server/background");
  await runInBackground(() => runXStep({ budgetMs: 20_000 }), { detach: true });
}

/** A forced refresh (Refresh button, ?refresh=1), then the light read, with what the refresh did. */
export async function refreshXView(): Promise<XDataView & { refresh: XRefreshOutcome | null }> {
  const report = await runXStep({ force: true, budgetMs: 18_000 }).catch(() => null);
  const view = await readXView();
  // Only messages this file wrote itself are passed on; anything else becomes a plain sentence.
  const plain = (e: string | undefined) => (!e ? null : /^(@CantonSignals|The @CantonSignals|X Data storage|The stored X sign-in)/.test(e) ? e : "The refresh did not finish; the last good data is shown.");
  return { ...view, refresh: report ? { ran: report.ran, skipped: report.skipped ?? null, stopped: report.stopped ?? null, error: plain(report.error) } : { ran: false, skipped: null, stopped: null, error: "The refresh did not finish; the last good data is shown." } };
}

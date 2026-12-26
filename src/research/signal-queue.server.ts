/* The waiting list between collecting and publishing. Collecting (feed-sync) only adds to it; the quarter-hour
   publishing step (signal-publish.server.ts) is the only thing that moves an item into feed_items.
   One feed_sync_state row per item (`signal-wait:<feed_items id>`), so two jobs writing at the same time never
   overwrite each other: collecting only inserts rows that do not exist, publishing only changes the one row it released. */

import type { PublishRun } from "./publish-run";

export const WAIT_PREFIX = "signal-wait:";
/** Only the best this many wait; the rest are dropped. */
export const WAIT_MAX = 300;
/** GitHub activity older than this is never published. */
export const GITHUB_MAX_AGE_MS = 24 * 3_600_000;
/** A released item keeps a small marker this long: it is never queued again, and the one-per-repository rule reads it. */
const MARKER_MS = 48 * 3_600_000;
const TABLE = "feed_sync_state";
const CHUNK = 25;
/** Waiting items looked at in one release before giving up (each one that is already listed is cleared on the way). */
const RELEASE_TRIES = 6;

export type FeedRow = { id: string; url: string; title: string; description: string; host: string; source_type: string; project_ids: string[]; published_at: string | null; meta: Record<string, unknown> };
export type WaitKind = "muse" | "github";
/** `rank`: lower is published first inside a kind. `at`: the item's true original date. */
export type Waiting = { kind: WaitKind; rank: number; at: string; repo?: string; row: FeedRow; article?: Record<string, unknown> };
type Stored = Waiting & { state: "waiting"; queuedAt: string };
type Brief = { key: string; state: string; kind: WaitKind; rank: number; at: string; repo: string | null; releasedAt: string | null };
export type Released = { type: WaitKind; title: string; url: string };

/* ---- GitHub choice: pure ---- */

export type GithubEvent = { id: string; type: string; created_at: string; actor?: { login?: string }; repo: { name: string }; payload: any };
export const GITHUB_RANK = { release: 0, merged: 1, opened: 2, push: 3 } as const;

/** Releases, then merged pull requests, then opened pull requests, then pushes; anything else is not a signal. */
export function githubRank(e: GithubEvent): number | null {
  const p = e.payload ?? {};
  if (e.type === "ReleaseEvent") return GITHUB_RANK.release;
  if (e.type === "PullRequestEvent") return p.action === "closed" && p.pull_request?.merged ? GITHUB_RANK.merged : p.action === "opened" ? GITHUB_RANK.opened : null;
  return e.type === "PushEvent" ? GITHUB_RANK.push : null;
}

const BOT = /\[bot\]$|-bot$|^(dependabot|renovate|github-actions|snyk|greenkeeper|mergify|imgbot|allcontributors|semantic-release|pre-commit-ci|codecov|copybara|web-flow)/i;
const DEPENDENCY_TITLE = /^(\w+\(deps[^)]*\)|deps|bump|update dependenc|chore: (bump|update dep)|\[snyk\]|renovate)/i;
const DEPENDENCY_BRANCH = /^(refs\/heads\/)?(dependabot|renovate|snyk-|deps[/-])/i;

/** Bots and automated dependency updates. A release counts whoever published it: most are cut by a build account. */
export function isAutomated(e: GithubEvent): boolean {
  const p = e.payload ?? {};
  if (e.type === "ReleaseEvent") return false;
  if (e.type === "PullRequestEvent") {
    const pr = p.pull_request ?? {};
    return BOT.test(String(pr.user?.login ?? e.actor?.login ?? "")) || DEPENDENCY_TITLE.test(String(pr.title ?? "").trim()) || DEPENDENCY_BRANCH.test(String(pr.head?.ref ?? ""));
  }
  return BOT.test(String(e.actor?.login ?? "")) || DEPENDENCY_BRANCH.test(String(p.ref ?? ""));
}

const kindOrder = (k: string) => (k === "muse" ? 0 : 1);
const time = (at: string | null) => Date.parse(at ?? "") || 0;
/** Best first: ready-made briefings, then GitHub by type; newest first inside a type. */
export const byBest = (a: Pick<Brief, "kind" | "rank" | "at">, b: Pick<Brief, "kind" | "rank" | "at">) =>
  kindOrder(a.kind) - kindOrder(b.kind) || a.rank - b.rank || time(b.at) - time(a.at);
const tooOld = (b: Pick<Brief, "kind" | "at">, now: number) => b.kind === "github" && now - time(b.at) > GITHUB_MAX_AGE_MS;

/** The order GitHub activity is released in: a repository that already had a signal in the last 24 hours goes to the
    back, so it is used only when nothing else is waiting. */
export function githubOrder(waiting: Brief[], released: Brief[], now: number): Brief[] {
  const recent = new Set(released.filter((r) => r.kind === "github" && r.repo && now - time(r.releasedAt) < GITHUB_MAX_AGE_MS).map((r) => r.repo));
  const fresh = waiting.filter((w) => !tooOld(w, now)).sort(byBest), seen = new Set<string>();
  const first: Brief[] = [], last: Brief[] = [];
  // One per repository in the front group too, so a backlog from one busy repository cannot fill consecutive slots.
  for (const w of fresh) {
    const repo = w.repo ?? w.key;
    if (recent.has(repo) || seen.has(repo)) last.push(w); else { seen.add(repo); first.push(w); }
  }
  return [...first, ...last];
}

/* ---- the list ---- */

const keyOf = (id: string) => WAIT_PREFIX + id;
const COLS = "key,state:value->>state,kind:value->>kind,rank:value->>rank,at:value->>at,repo:value->>repo,releasedAt:value->>releasedAt";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function readList(db: any): Promise<Brief[]> {
  const { data, error } = await db.from(TABLE).select(COLS).like("key", `${WAIT_PREFIX}%`).limit(1000);
  if (error) throw new Error(`Waiting list read failed: ${error.message}`);
  return ((data ?? []) as Record<string, string | null>[]).map((r) => ({ key: String(r["key"]), state: String(r["state"] ?? ""), kind: r["kind"] === "muse" ? "muse" : "github", rank: Number(r["rank"] ?? 9), at: String(r["at"] ?? ""), repo: r["repo"] ?? null, releasedAt: r["releasedAt"] ?? null }));
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function listedIds(db: any, ids: string[]): Promise<Set<string>> {
  const pages = await Promise.all(Array.from({ length: Math.ceil(ids.length / 100) }, (_, i) => db.from("feed_items").select("id").in("id", ids.slice(i * 100, i * 100 + 100))));
  const listed = new Set<string>();
  for (const { data, error } of pages) {
    if (error) throw new Error(`Feed read failed: ${error.message}`);
    for (const r of (data ?? []) as { id: string }[]) listed.add(r.id);
  }
  return listed;
}

/** Adds collected items to the waiting list and returns how many were new. Never writes to feed_items.
    Left out: anything already listed, already waiting or already released, and GitHub activity older than 24 hours.
    Only the best WAIT_MAX stay; an item that would not make that cut is not written at all. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function enqueueSignals(db: any, found: Waiting[], now = Date.now()): Promise<number> {
  const items = [...new Map(found.filter((w) => w.row.id && w.row.url && w.row.title && !tooOld(w, now)).map((w) => [w.row.id, w])).values()];
  if (!items.length) return 0;
  const [list, listed] = await Promise.all([readList(db), listedIds(db, items.map((w) => w.row.id))]);
  const known = new Set(list.map((l) => l.key));
  const fresh = items.filter((w) => !listed.has(w.row.id) && !known.has(keyOf(w.row.id)));
  const waiting = list.filter((l) => l.state === "waiting");
  const alive = waiting.filter((l) => !tooOld(l, now));
  const best = [...alive, ...fresh.map((w) => ({ key: keyOf(w.row.id), kind: w.kind, rank: w.rank, at: w.at }))].sort(byBest).slice(0, WAIT_MAX);
  const keep = new Set(best.map((b) => b.key));
  const add = fresh.filter((w) => keep.has(keyOf(w.row.id)));
  const drop = [
    ...waiting.filter((l) => !keep.has(l.key)).map((l) => l.key),
    ...list.filter((l) => l.state !== "waiting" && now - time(l.releasedAt) > MARKER_MS).map((l) => l.key),
  ];
  const queuedAt = new Date(now).toISOString();
  for (let i = 0; i < add.length; i += CHUNK) {
    const rows = add.slice(i, i + CHUNK).map((w) => ({ key: keyOf(w.row.id), value: { state: "waiting", queuedAt, ...w } satisfies Stored, updated_at: queuedAt }));
    // Insert only: a row another run just added, or the marker of an item released a moment ago, is never overwritten.
    const { error } = await db.from(TABLE).upsert(rows, { onConflict: "key", ignoreDuplicates: true });
    if (error) throw new Error(`Waiting list save failed: ${error.message}`);
  }
  for (let i = 0; i < drop.length; i += 100) await db.from(TABLE).delete().in("key", drop.slice(i, i + 100));
  return add.length;
}

/** Publishes the best waiting item of `kind`: the same row, with the same id and its true original date. Null when
    nothing is waiting. The row is inserted only if it is not listed yet, so a retry or an overlap can never list it twice. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function releaseWaiting(db: any, kind: WaitKind, now = Date.now(), run?: PublishRun): Promise<Released | null> {
  const list = await readList(db);
  const waiting = list.filter((l) => l.state === "waiting" && l.kind === kind);
  const order = kind === "github" ? githubOrder(waiting, list.filter((l) => l.state === "released"), now) : [...waiting].sort(byBest);
  const clear = waiting.filter((w) => tooOld(w, now)).map((w) => w.key);
  let released: Released | null = null;
  for (const pick of order.slice(0, RELEASE_TRIES)) {
    const { data, error } = await db.from(TABLE).select("value").eq("key", pick.key).maybeSingle();
    if (error) throw new Error(`Waiting list read failed: ${error.message}`);
    const item = data?.value as Stored | undefined;
    if (!item || item.state !== "waiting" || !item.row?.id) continue;
    if (run && !run.enter()) break; // the publishing step closed this run: nothing more may become visible
    if (item.article) {
      // A briefing brings its finished article. It is stored first, and only for a briefing that is not listed yet.
      if ((await listedIds(db, [item.row.id])).size) { clear.push(pick.key); continue; }
      const saved = await db.from("feed_articles").upsert(item.article, { onConflict: "url" });
      if (saved.error) throw new Error(`Article save failed: ${saved.error.message}`);
    }
    const added = await db.from("feed_items").upsert(item.row, { onConflict: "id", ignoreDuplicates: true }).select("id");
    if (added.error) throw new Error(`Feed save failed: ${added.error.message}`);
    if (!added.data?.length) { clear.push(pick.key); continue; } // listed already: not a new signal
    const at = new Date().toISOString();
    // If this marker is lost, the next release finds the item listed and clears it; it cannot be published twice.
    await db.from(TABLE).update({ value: { state: "released", kind, rank: item.rank, at: item.at, ...(item.repo ? { repo: item.repo } : {}), releasedAt: at }, updated_at: at }).eq("key", pick.key);
    released = { type: kind, title: item.row.title, url: item.row.url };
    break;
  }
  for (let i = 0; i < clear.length; i += 100) await db.from(TABLE).delete().in("key", clear.slice(i, i + 100));
  return released;
}

/** How many items are waiting, by kind. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function waitingCount(db: any): Promise<Record<WaitKind, number>> {
  const waiting = (await readList(db)).filter((l) => l.state === "waiting");
  return { muse: waiting.filter((w) => w.kind === "muse").length, github: waiting.filter((w) => w.kind === "github").length };
}

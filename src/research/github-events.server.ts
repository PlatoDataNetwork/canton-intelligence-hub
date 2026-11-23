import { gh } from "./github-sync.server";
import { eventToRow, hashId, GITHUB_RESYNC_MS } from "./feed-sync.server";
import { DAILY_GITHUB_MS, GITHUB_JOB_BUDGET_MS, githubPool, selectGithubDue } from "./github-policy";
import { readGithubAccounts } from "./github-inventory.server";
import { githubPageComplete } from "./github-events-policy";
import repoNames from "./github-repos.json";

type Event = Parameters<typeof eventToRow>[0];
type State = { synced?: Record<string, string>; attempted?: Record<string, string>; pages?: Record<string, number>; kinds?: Record<string, "orgs" | "users">; heads?: Record<string, string>; nextHeads?: Record<string, string> };

export function githubEventRow(event: Event, owner: { login: string; projectIds: string[] }) {
  const normal = eventToRow(event, owner);
  if (normal) return normal;
  if (!event.repo?.name) return null;
  const payload = event.payload ?? {};
  const subject = payload.issue ?? payload.pull_request ?? payload.comment ?? payload.release ?? {};
  const action = String(payload.action ?? event.type.replace(/Event$/, ""));
  return {
    id: hashId(`gh:${event.id}`), url: subject.html_url ?? `https://github.com/${event.repo.name}`,
    title: `${event.repo.name}: ${event.type.replace(/Event$/, "")} ${action}${subject.title ? ` — ${subject.title}` : ""}`,
    description: String(subject.body ?? payload.description ?? "").replace(/\s+/g, " ").slice(0, 400),
    host: "github.com", source_type: "github", project_ids: owner.projectIds, published_at: event.created_at,
    meta: { repo: event.repo.name, event: event.type, login: owner.login },
  };
}

/** Company activity hourly, every verified contributor daily; developer signals stay Canton-related. */
export async function runGithubEventsSync(deadline = Date.now() + GITHUB_JOB_BUDGET_MS) {
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  const { data, error } = await db.from("feed_sync_state").select("value").eq("key", "github-events").maybeSingle();
  if (error) throw error;
  const state = (data?.value ?? {}) as State;
  const synced = state.synced ?? {}, attempted = state.attempted ?? {}, pages = state.pages ?? {}, kinds = state.kinds ?? {}, heads = state.heads ?? {}, nextHeads = state.nextHeads ?? {};
  const owners = await readGithubAccounts();
  const developers = new Set(owners.filter((owner) => owner.developer).map((owner) => owner.login));
  const freshness = (login: string) => developers.has(login) ? DAILY_GITHUB_MS : GITHUB_RESYNC_MS;
  const due = selectGithubDue(owners.map((o) => o.login), synced, attempted, Date.now(), freshness, 12);
  const cantonRepos = new Set(repoNames.map((name) => name.toLowerCase()));
  const map = new Map(owners.map((o) => [o.login, o]));
  const results = await githubPool(due, async (login) => {
    const owner = map.get(login);
    if (!owner) return { login, signals: 0, ok: false };
    let signals = 0;
    try {
      let kind = kinds[login] ?? (owner.developer ? "users" : "orgs");
      const page = pages[login] ?? 1;
      const path = (type: string) => `${type}/${encodeURIComponent(login)}/events${type === "users" ? "/public" : ""}?per_page=100&page=${page}`;
      let response = await gh(path(kind), deadline - 400);
      if (response.status === 404 && !kinds[login]) { kind = "users"; response = await gh(path(kind), deadline - 400); }
      if (!response.ok) throw new Error(`GitHub events ${login} [${response.status}]: ${(await response.text()).slice(0, 200)}`);
      const events = await response.json() as Event[];
      const rows = events.filter((event) => !owner.developer || cantonRepos.has(event.repo?.name?.toLowerCase() ?? ""))
        .map((event) => githubEventRow(event, owner)).filter((row) => row !== null);
      if (rows.length) {
        const { error: writeError } = await db.from("feed_items").upsert(rows as never, { onConflict: "id" });
        if (writeError) throw writeError;
      }
      signals = rows.length;
      kinds[login] = kind;
      // Pages persist between bounded invocations; success is recorded only after the last page.
      if (page === 1 && events[0]) nextHeads[login] = events[0].id;
      if (!githubPageComplete(events.map((event) => event.id), page, heads[login])) { pages[login] = page + 1; delete attempted[login]; }
      else {
        delete pages[login]; synced[login] = new Date().toISOString(); delete attempted[login];
        if (nextHeads[login]) heads[login] = nextHeads[login];
        delete nextHeads[login];
      }
      return { login, signals, ok: true };
    } catch (error) {
      console.error(String(error));
      attempted[login] = new Date().toISOString();
      return { login, signals, ok: false };
    }
  }, deadline - 400);
  const { error: stateError } = await db.from("feed_sync_state").upsert({ key: "github-events", value: { synced, attempted, pages, kinds, heads, nextHeads } as never, updated_at: new Date().toISOString() });
  if (stateError) throw stateError;
  return { accounts: results.filter((r) => r.ok).length, failed: results.filter((r) => !r.ok).map((r) => r.login), signals: results.reduce((n, r) => n + r.signals, 0), trackedAccounts: owners.length, remaining: selectGithubDue(owners.map((o) => o.login), synced, {}, Date.now(), freshness, 100_000).length };
}
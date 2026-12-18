import { createClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { SANDBOX_KEY, SANDBOX_URL } from "./sandbox-source";

/**
 * One-time copy of the sandbox CRM into this site's CRM. Runs in a signed-in team member's browser, so every
 * write goes through the team-only access rules. Re-running it never creates duplicates and never overwrites
 * work done here: contacts match on GitHub login and existing ones are left alone; notes, activity, tasks,
 * campaigns and campaign members are skipped when an identical one already exists. People ids from the sandbox
 * (owners, assignees, authors) don't exist on this site, so they are left empty.
 */
const sandbox = createClient(SANDBOX_URL, SANDBOX_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
// Rows move between two databases with different ids, so they are handled as plain records here.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const live = supabase as any;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = any;
export type Progress = (step: string, done: number, total: number) => void;
export type ImportReport = Record<string, { source: number; added: number; skipped: number }>;

const CONTACT_FIELDS = [
  "github_login", "github_id", "name", "avatar_url", "profile_url", "company", "blog", "location", "bio",
  "public_email", "twitter_username", "followers", "public_repos", "github_created_at", "roles", "orgs", "repos",
  "canton_core", "scope", "contributions", "repo_count", "last_activity", "contributions_detail", "stage", "tags",
  "next_follow_up", "last_touched_at", "created_at",
] as const;

async function readAll(client: typeof sandbox | typeof live, table: string, select: string, order: string, onPage?: (n: number) => void) {
  const out: Row[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await client.from(table).select(select).order(order).range(from, from + 999);
    if (error) throw new Error(`${table}: ${error.message}`);
    out.push(...((data ?? []) as unknown as Row[]));
    onPage?.(out.length);
    if (!data || data.length < 1000) return out;
  }
}

async function insertBatches(table: string, rows: Row[], progress: Progress, step: string, opts?: { onConflict: string }) {
  for (let i = 0; i < rows.length; i += 500) {
    const batch = rows.slice(i, i + 500);
    const q = opts
      ? live.from(table).upsert(batch, { onConflict: opts.onConflict, ignoreDuplicates: true })
      : live.from(table).insert(batch);
    const { error } = await q;
    if (error) throw new Error(`${table}: ${error.message}`);
    progress(step, Math.min(i + 500, rows.length), rows.length);
  }
}

/** Collapse rows that are the same thing logged twice within a minute (double clicks in the sandbox). */
function dedupe(rows: Row[], key: (r: Row) => string) {
  const seen = new Set<string>();
  return rows.filter((r) => {
    const k = key(r);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}
const minute = (t: unknown) => String(t ?? "").slice(0, 16);

export async function importSandboxCrm(progress: Progress): Promise<ImportReport> {
  const report: ImportReport = {};

  // Contacts
  progress("Reading sandbox developers", 0, 0);
  const src = await readAll(sandbox, "crm_contacts", ["id", ...CONTACT_FIELDS].join(","), "github_login", (n) =>
    progress("Reading sandbox developers", n, 0),
  );
  const loginBySandboxId = new Map(src.map((c) => [String(c.id), String(c.github_login)]));
  const existing = new Set((await readAll(live, "crm_contacts", "github_login", "github_login")).map((c) => String(c.github_login)));
  const toAdd = src
    .filter((c) => !existing.has(String(c.github_login)))
    .map((c) => Object.fromEntries(CONTACT_FIELDS.map((f) => [f, c[f]])));
  await insertBatches("crm_contacts", toAdd, progress, "Copying developers", { onConflict: "github_login" });
  report["developers"] = { source: src.length, added: toAdd.length, skipped: src.length - toAdd.length };

  // Map sandbox contact ids to this site's ids through the GitHub login.
  const liveIdByLogin = new Map(
    (await readAll(live, "crm_contacts", "id,github_login", "github_login")).map((c) => [String(c.github_login), String(c.id)]),
  );
  const liveContact = (sandboxId: unknown) => liveIdByLogin.get(loginBySandboxId.get(String(sandboxId)) ?? "");

  // Notes, activity and tasks: copy each once, keyed on what it says and when.
  const children: Array<{ table: string; label: string; select: string; key: (r: Row) => string; map: (r: Row, cid: string) => Row }> = [
    {
      table: "crm_notes", label: "notes", select: "contact_id,body,created_at",
      key: (r) => `${r.contact_id}|${r.body}|${minute(r.created_at)}`,
      map: (r, cid) => ({ contact_id: cid, body: r.body, created_at: r.created_at, author_id: null }),
    },
    {
      table: "crm_activities", label: "activity", select: "contact_id,kind,summary,occurred_at,created_at",
      key: (r) => `${r.contact_id}|${r.kind}|${r.summary}|${minute(r.occurred_at)}`,
      map: (r, cid) => ({ contact_id: cid, kind: r.kind, summary: r.summary, occurred_at: r.occurred_at, created_at: r.created_at, actor_id: null }),
    },
    {
      table: "crm_tasks", label: "tasks", select: "contact_id,title,due_date,done,done_at,created_at",
      key: (r) => `${r.contact_id}|${r.title}|${r.due_date}`,
      map: (r, cid) => ({ contact_id: cid, title: r.title, due_date: r.due_date, done: r.done, done_at: r.done_at, created_at: r.created_at, assignee_id: null, created_by: null }),
    },
  ];
  for (const c of children) {
    progress(`Reading sandbox ${c.label}`, 0, 0);
    const rows = (await readAll(sandbox, c.table, c.select, "created_at"))
      .map((r) => ({ r, cid: liveContact(r.contact_id) }))
      .filter((x): x is { r: Row; cid: string } => !!x.cid)
      .map(({ r, cid }) => c.map(r, cid));
    const unique = dedupe(rows, c.key);
    const have = new Set((await readAll(live, c.table, c.select, "created_at")).map(c.key));
    const add = unique.filter((r) => !have.has(c.key(r)));
    await insertBatches(c.table, add, progress, `Copying ${c.label}`);
    report[c.label] = { source: rows.length, added: add.length, skipped: rows.length - add.length };
  }

  // Campaigns match on name; members on (campaign, developer).
  progress("Reading sandbox campaigns", 0, 0);
  const camps = await readAll(sandbox, "crm_campaigns", "id,name,description,channel,status,created_at", "created_at");
  const liveCamps = await readAll(live, "crm_campaigns", "id,name", "created_at");
  const liveCampByName = new Map(liveCamps.map((c) => [String(c.name), String(c.id)]));
  let campAdded = 0;
  for (const c of camps) {
    if (liveCampByName.has(String(c.name))) continue;
    const { data, error } = await live
      .from("crm_campaigns")
      .insert({ name: c.name, description: c.description, channel: c.channel, status: c.status, created_at: c.created_at, created_by: null })
      .select("id")
      .single();
    if (error) throw new Error(`crm_campaigns: ${error.message}`);
    liveCampByName.set(String(c.name), String((data as Row).id));
    campAdded++;
  }
  report["campaigns"] = { source: camps.length, added: campAdded, skipped: camps.length - campAdded };
  const campName = new Map(camps.map((c) => [String(c.id), String(c.name)]));
  const members = (await readAll(sandbox, "crm_campaign_members", "campaign_id,contact_id,status,added_at,created_at", "created_at"))
    .map((m) => ({
      campaign_id: liveCampByName.get(campName.get(String(m.campaign_id)) ?? ""),
      contact_id: liveContact(m.contact_id),
      status: m.status,
      added_at: m.added_at,
      created_at: m.created_at,
    }))
    .filter((m) => m.campaign_id && m.contact_id) as Row[];
  await insertBatches("crm_campaign_members", members, progress, "Copying campaign members", { onConflict: "campaign_id,contact_id" });
  report["campaign members"] = { source: members.length, added: members.length, skipped: 0 };

  return report;
}

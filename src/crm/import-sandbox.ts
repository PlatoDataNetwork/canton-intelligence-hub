import { createClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { SANDBOX_KEY, SANDBOX_URL } from "./sandbox-source";
import { crmAdmin } from "./access";
import { ensureRows, loadDirectory } from "./directory";

/**
 * One-time copy of the sandbox CRM into this site's CRM. Runs in a signed-in admin's browser: the
 * database accepts records without an author (all of these) from admins only. Developers themselves come from the /developers directory;
 * only CRM work is copied, matched by GitHub login. Re-running it never creates duplicates and never overwrites
 * work done here; notes, activity, tasks,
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
  if (!(await crmAdmin())) throw new Error("Only CRM admins can copy data from the sandbox.");
  const report: ImportReport = {};

  // Developers come from the /developers directory, not from the sandbox. Only CRM work moves across:
  // stage, tags, follow-up and email for developers the sandbox team worked on, matched by GitHub login.
  progress("Reading sandbox CRM work", 0, 0);
  const src = await readAll(sandbox, "crm_contacts", "id,github_login,stage,tags,next_follow_up,last_touched_at,public_email", "github_login");
  const loginBySandboxId = new Map(src.map((c) => [String(c.id), String(c.github_login)]));
  const childIds = new Set<string>();
  for (const t of ["crm_notes", "crm_activities", "crm_tasks", "crm_campaign_members"])
    for (const r of await readAll(sandbox, t, "contact_id", "contact_id")) childIds.add(String(r.contact_id));
  const worked = src.filter((c) => c.stage !== "new" || c.tags?.length || c.next_follow_up || childIds.has(String(c.id)));
  const dir = await loadDirectory();
  const inDir = worked.filter((c) => dir.byKey.has(String(c.github_login).toLowerCase()));
  const ids = await ensureRows(inDir.map((c) => String(c.github_login)));
  const liveState = new Map(
    (await readAll(live, "crm_contacts", "id,github_login,stage,tags,next_follow_up", "github_login")).map((c) => [String(c.github_login).toLowerCase(), c]),
  );
  let updated = 0;
  for (const c of inDir) {
    const l = liveState.get(String(c.github_login).toLowerCase());
    if (!l || l.stage !== "new" || l.tags?.length || l.next_follow_up) continue; // already worked on here: keep it
    const { error } = await live
      .from("crm_contacts")
      .update({ stage: c.stage, tags: c.tags ?? [], next_follow_up: c.next_follow_up, last_touched_at: c.last_touched_at, public_email: c.public_email })
      .eq("id", l.id);
    if (error) throw new Error(`crm_contacts: ${error.message}`);
    updated++;
  }
  report["developers worked on"] = { source: worked.length, added: updated, skipped: worked.length - updated };
  const liveContact = (sandboxId: unknown) => ids.get((loginBySandboxId.get(String(sandboxId)) ?? "").toLowerCase());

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

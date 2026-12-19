import { supabase } from "@/integrations/supabase/client";
import type { Tables, TablesInsert } from "@/integrations/supabase/types";
import { allDirectoryContacts, directoryContact, realIds } from "./directory";

export type Contact = Tables<"crm_contacts">;
export type Note = Tables<"crm_notes">;
export type Activity = Tables<"crm_activities">;
export type Task = Tables<"crm_tasks">;
export type Campaign = Tables<"crm_campaigns">;
export type CampaignMember = Tables<"crm_campaign_members">;
export type TeamMember = { user_id: string; display_name: string | null };

export const STAGES = ["new", "contacted", "replied", "meeting", "won", "lost"] as const;
export type Stage = (typeof STAGES)[number];
export const STAGE_LABEL: Record<Stage, string> = {
  new: "New",
  contacted: "Contacted",
  replied: "Replied",
  meeting: "Meeting",
  won: "Won",
  lost: "Lost",
};

export const SCOPES = {
  canton_core: "Canton core repos",
  directory: "Directory repos",
  feed: "Feed-only repos",
  org: "Org owners and members",
} as const;

export const ACTIVITY_KINDS = [
  "call",
  "message",
  "email",
  "github",
  "x_dm",
  "meeting",
  "note",
  "stage_change",
] as const;
export type ActivityKind = (typeof ACTIVITY_KINDS)[number];
export const ACTIVITY_LABEL: Record<ActivityKind, string> = {
  call: "Call",
  message: "Message",
  email: "Email",
  github: "GitHub",
  x_dm: "X message",
  meeting: "Meeting",
  note: "Note",
  stage_change: "Stage change",
};

export const SORTS = {
  contributions: "Most contributions",
  last_activity: "Most recent activity",
  repo_count: "Most repositories",
  last_touched_at: "Recently touched",
  next_follow_up: "Next follow-up",
  github_login: "Login A–Z",
} as const;
/** Sorts that read naturally oldest/first-letter first. */
const ASC_SORTS: SortKey[] = ["github_login", "next_follow_up"];
export const sortAscending = (f: Pick<Filters, "sort" | "dir">) =>
  f.dir ? f.dir === "asc" : ASC_SORTS.includes(f.sort ?? "contributions");
export type SortKey = keyof typeof SORTS;

export type Filters = {
  q?: string | undefined;
  org?: string | undefined;
  repo?: string | undefined;
  location?: string | undefined;
  company?: string | undefined;
  tag?: string | undefined;
  stage?: string | undefined;
  owner?: string | undefined;
  core?: boolean | undefined;
  scope?: string | undefined;
  reach?: "email" | "x" | "any" | undefined;
  /** Follow-up date set and due today or earlier. */
  due?: boolean | undefined;
  sort?: SortKey | undefined;
  dir?: "asc" | "desc" | undefined;
};

/** The list columns; contributions_detail stays on the detail page. */
export const LIST_COLUMNS =
  "id,github_login,name,avatar_url,profile_url,company,location,blog,public_email,twitter_username,followers,public_repos,roles,orgs,repos,canton_core,scope,contributions,repo_count,last_activity,stage,owner_id,tags,next_follow_up,last_touched_at" as const;
export type ListContact = Pick<
  Contact,
  | "id"
  | "github_login"
  | "name"
  | "avatar_url"
  | "profile_url"
  | "company"
  | "location"
  | "blog"
  | "public_email"
  | "twitter_username"
  | "followers"
  | "public_repos"
  | "roles"
  | "orgs"
  | "repos"
  | "canton_core"
  | "scope"
  | "contributions"
  | "repo_count"
  | "last_activity"
  | "stage"
  | "owner_id"
  | "tags"
  | "next_follow_up"
  | "last_touched_at"
>;

const norm = (s: string) => s.trim().toLowerCase();
const has = (v: string | null | undefined, needle: string) => !!v && v.toLowerCase().includes(needle);

/** Filters run in the browser over the whole directory (about 20k developers). */
export function matches(c: Contact, f: Filters, today = new Date().toISOString().slice(0, 10)) {
  const q = f.q ? norm(f.q) : "";
  if (q && !(has(c.github_login, q) || has(c.name, q) || has(c.company, q) || has(c.location, q))) return false;
  if (f.org && !c.orgs.includes(f.org)) return false;
  if (f.repo && !c.repos.includes(f.repo)) return false;
  if (f.location && norm(f.location) && !has(c.location, norm(f.location))) return false;
  if (f.company && norm(f.company) && !has(c.company, norm(f.company))) return false;
  if (f.tag && !c.tags.includes(f.tag)) return false;
  if (f.stage && c.stage !== f.stage) return false;
  if (f.owner === "none" ? c.owner_id !== null : f.owner && c.owner_id !== f.owner) return false;
  if (f.core && !c.canton_core) return false;
  if (f.scope && c.scope !== f.scope) return false;
  if (f.reach === "email" && !c.public_email) return false;
  if (f.reach === "x" && !c.twitter_username) return false;
  if (f.reach === "any" && !(c.public_email || c.twitter_username || c.blog)) return false;
  if (f.due && !(c.next_follow_up && c.next_follow_up <= today)) return false;
  return true;
}

function sorted(rows: Contact[], f: Filters) {
  const key = f.sort ?? "contributions";
  const dir = sortAscending(f) ? 1 : -1;
  const val = (c: Contact) => c[key] as string | number | null;
  return rows.sort((a, b) => {
    const x = val(a), y = val(b);
    if (x === y || (x == null && y == null)) return a.github_login.localeCompare(b.github_login);
    if (x == null) return 1;
    if (y == null) return -1;
    return (x < y ? -1 : 1) * dir;
  });
}

async function filtered(f: Filters) {
  return sorted((await allDirectoryContacts()).filter((c) => matches(c, f)), f);
}

export async function listContacts(f: Filters, from: number, to: number) {
  const rows = await filtered(f);
  return { rows: rows.slice(from, to + 1) as ListContact[], count: rows.length };
}

/** Every matching developer (directory facts merged with CRM state). */
export async function allContacts(f: Filters, _columns = "*", cap = Infinity) {
  const rows = await filtered(f);
  return rows.length > cap ? rows.slice(0, cap) : rows;
}

export type Facets = {
  orgs: [string, number][];
  repos: [string, number][];
  tags: [string, number][];
  total: number;
};
/** Total number of developers matching the filters. */
export async function countContacts(f: Filters = {}) {
  return (await allDirectoryContacts()).filter((c) => matches(c, f)).length;
}

export async function loadFacets(): Promise<Facets> {
  const rows = await allDirectoryContacts();
  const count = (key: "orgs" | "repos" | "tags") => {
    const m = new Map<string, number>();
    rows.forEach((r) => r[key]?.forEach((v) => m.set(v, (m.get(v) ?? 0) + 1)));
    return [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  };
  return { orgs: count("orgs"), repos: count("repos"), tags: count("tags"), total: rows.length };
}

export const getContact = (login: string) => directoryContact(login);

export async function updateContacts(given: string[], patch: Partial<Contact>) {
  const ids = await realIds(given);
  for (let i = 0; i < ids.length; i += 200) {
    const { error } = await supabase
      .from("crm_contacts")
      .update(patch)
      .in("id", ids.slice(i, i + 200));
    if (error) throw error;
  }
}

export async function logActivity(given: TablesInsert<"crm_activities">[]) {
  const ids = await realIds(given.map((r) => r.contact_id));
  const rows = given.map((r, i) => ({ ...r, contact_id: ids[i]! }));
  for (let i = 0; i < rows.length; i += 500) {
    const { error } = await supabase.from("crm_activities").insert(rows.slice(i, i + 500));
    if (error) throw error;
  }
}

/** Contacts grouped by their current tag list, so one update covers every contact in a group. */
async function retag(
  contacts: Pick<Contact, "id" | "tags">[],
  next: (tags: string[]) => string[] | null,
) {
  const groups = new Map<string, { tags: string[]; ids: string[] }>();
  for (const c of contacts) {
    const tags = next(c.tags);
    if (!tags) continue;
    const key = JSON.stringify(c.tags);
    const g = groups.get(key) ?? { tags, ids: [] };
    g.ids.push(c.id);
    groups.set(key, g);
  }
  for (const g of groups.values()) await updateContacts(g.ids, { tags: g.tags });
}

/** Change stage for one or more contacts and log the change on each. */
export async function setStage(contacts: Pick<Contact, "id" | "stage">[], stage: Stage) {
  const moving = contacts.filter((c) => c.stage !== stage);
  if (!moving.length) return;
  await updateContacts(
    moving.map((c) => c.id),
    { stage },
  );
  await logActivity(
    moving.map((c) => ({
      contact_id: c.id,
      kind: "stage_change",
      summary: `${STAGE_LABEL[c.stage as Stage] ?? c.stage} → ${STAGE_LABEL[stage]}`,
    })),
  );
}

/** A message action: log the touch, stamp last_touched_at, and move a New contact to Contacted. */
export async function logTouch(
  c: Pick<Contact, "id" | "stage">,
  kind: ActivityKind,
  summary: string,
) {
  await logActivity([{ contact_id: c.id, kind, summary }]);
  await updateContacts([c.id], { last_touched_at: new Date().toISOString() });
  if (c.stage === "new") await setStage([c], "contacted");
}

export async function addTags(contacts: Pick<Contact, "id" | "tags">[], tag: string) {
  const t = tag.trim().toLowerCase();
  if (!t) return;
  await retag(contacts, (tags) => (tags.includes(t) ? null : [...tags, t]));
}

export async function removeTag(contacts: Pick<Contact, "id" | "tags">[], tag: string) {
  const t = tag.trim().toLowerCase();
  await retag(contacts, (tags) => (tags.includes(t) ? tags.filter((x) => x !== t) : null));
}

export async function loadTeam(): Promise<TeamMember[]> {
  const { data, error } = await supabase.rpc("crm_team");
  if (error) throw error;
  return (data ?? []) as TeamMember[];
}

export const teamLabel = (team: TeamMember[] | undefined, id: string | null | undefined) => {
  if (!id) return "Unassigned";
  const m = team?.find((t) => t.user_id === id);
  return m ? m.display_name || "Team member" : "Former member";
};

export async function addToCampaign(campaignId: string, given: string[]) {
  const contactIds = await realIds(given);
  for (let i = 0; i < contactIds.length; i += 500) {
    const { error } = await supabase.from("crm_campaign_members").upsert(
      contactIds.slice(i, i + 500).map((contact_id) => ({ campaign_id: campaignId, contact_id })),
      { onConflict: "campaign_id,contact_id", ignoreDuplicates: true },
    );
    if (error) throw error;
  }
}

export function channels(
  c: Pick<Contact, "profile_url" | "twitter_username" | "public_email" | "blog" | "github_login">,
) {
  const site = c.blog ? (/^https?:\/\//i.test(c.blog) ? c.blog : `https://${c.blog}`) : null;
  return {
    github: c.profile_url || `https://github.com/${c.github_login}`,
    x: c.twitter_username ? `https://x.com/${c.twitter_username}` : null,
    email: c.public_email ? `mailto:${c.public_email}` : null,
    site,
  };
}

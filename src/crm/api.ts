import { supabase } from "@/integrations/supabase/client";
import type { Tables, TablesInsert } from "@/integrations/supabase/types";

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
  followers: "Most followers",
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

const clean = (s: string) => s.replace(/[%,()*\\]/g, " ").trim();

/* Every Supabase filter builder has these methods; typed loosely so any select() shape fits. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Loose = any;
type FilterBuilder = {
  or: Loose;
  contains: Loose;
  ilike: Loose;
  eq: Loose;
  is: Loose;
  not: Loose;
  lte: Loose;
};
export function applyFilters<Q extends FilterBuilder>(query: Q, f: Filters): Q {
  let q = query;
  const s = f.q ? clean(f.q) : "";
  if (s)
    q = q.or(`github_login.ilike.%${s}%,name.ilike.%${s}%,company.ilike.%${s}%,bio.ilike.%${s}%`);
  if (f.org) q = q.contains("orgs", [f.org]);
  if (f.repo) q = q.contains("repos", [f.repo]);
  if (f.location && clean(f.location)) q = q.ilike("location", `%${clean(f.location)}%`);
  if (f.company && clean(f.company)) q = q.ilike("company", `%${clean(f.company)}%`);
  if (f.tag) q = q.contains("tags", [f.tag]);
  if (f.stage) q = q.eq("stage", f.stage);
  if (f.owner === "none") q = q.is("owner_id", null);
  else if (f.owner) q = q.eq("owner_id", f.owner);
  if (f.core) q = q.eq("canton_core", true);
  if (f.scope) q = q.eq("scope", f.scope);
  if (f.reach === "email") q = q.not("public_email", "is", null);
  else if (f.reach === "x") q = q.not("twitter_username", "is", null);
  else if (f.reach === "any")
    q = q.or("public_email.not.is.null,twitter_username.not.is.null,blog.not.is.null");
  if (f.due) q = q.lte("next_follow_up", new Date().toISOString().slice(0, 10));
  return q;
}

export async function listContacts(f: Filters, from: number, to: number) {
  const sort = f.sort ?? "contributions";
  const ascending = sortAscending(f);
  const q = applyFilters(supabase.from("crm_contacts").select(LIST_COLUMNS, { count: "exact" }), f)
    .order(sort, { ascending, nullsFirst: false })
    .order("github_login", { ascending: true })
    .range(from, to);
  const { data, error, count } = await q;
  if (error) throw error;
  return { rows: (data ?? []) as ListContact[], count: count ?? 0 };
}

/** Every matching row, 1000 at a time (PostgREST's page cap). */
export async function allContacts(f: Filters, columns = "*", cap = Infinity) {
  const out: Contact[] = [];
  const sort = f.sort ?? "contributions";
  for (let from = 0; from < cap; from += 1000) {
    const { data, error } = await applyFilters(supabase.from("crm_contacts").select(columns), f)
      .order(sort, { ascending: sortAscending(f), nullsFirst: false })
      .order("github_login", { ascending: true })
      .range(from, from + 999);
    if (error) throw error;
    out.push(...((data ?? []) as unknown as Contact[]));
    if (!data || data.length < 1000) break;
  }
  return out.length > cap ? out.slice(0, cap) : out;
}

export type Facets = {
  orgs: [string, number][];
  repos: [string, number][];
  tags: [string, number][];
  total: number;
};
/** Total number of contacts, without loading rows. */
export async function countContacts(f: Filters = {}) {
  const { count, error } = await applyFilters(
    supabase.from("crm_contacts").select("id", { count: "exact", head: true }),
    f,
  );
  if (error) throw error;
  return count ?? 0;
}

export async function loadFacets(): Promise<Facets> {
  const rows = (await allContacts({}, "orgs,repos,tags")) as unknown as {
    orgs: string[];
    repos: string[];
    tags: string[];
  }[];
  const count = (key: "orgs" | "repos" | "tags") => {
    const m = new Map<string, number>();
    rows.forEach((r) => r[key]?.forEach((v) => m.set(v, (m.get(v) ?? 0) + 1)));
    return [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  };
  return { orgs: count("orgs"), repos: count("repos"), tags: count("tags"), total: rows.length };
}

export async function getContact(login: string) {
  const { data, error } = await supabase
    .from("crm_contacts")
    .select("*")
    .eq("github_login", login)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function updateContacts(ids: string[], patch: Partial<Contact>) {
  for (let i = 0; i < ids.length; i += 200) {
    const { error } = await supabase
      .from("crm_contacts")
      .update(patch)
      .in("id", ids.slice(i, i + 200));
    if (error) throw error;
  }
}

export async function logActivity(rows: TablesInsert<"crm_activities">[]) {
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

export async function addToCampaign(campaignId: string, contactIds: string[]) {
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

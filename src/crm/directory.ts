import { supabase } from "@/integrations/supabase/client";
import { developerQuery, githubLink, parseIndex, type DevProfile, type DevRow } from "@/developers/data";
import type { Contact } from "./api";

/**
 * The CRM's developer list is the /developers directory itself (public/canton/data/developers), not a copy.
 * The database only keeps CRM work per developer (stage, owner, tags, follow-up, notes, tasks, activity,
 * campaigns) in crm_contacts, keyed by `github_login` = the developer's GitHub login, or the directory id
 * when GitHub login is unknown. A developer gets a crm_contacts row the first time the team works on them.
 */
const BASE = "/canton/data/developers";
/** List rows not yet worked on carry this id prefix; write paths swap it for a real crm_contacts id. */
export const DRAFT = "dev:";

type Profile = [company: string, location: string, blog: string, x: string];
type Dir = { rows: DevRow[]; byKey: Map<string, DevRow>; profiles: Record<string, Profile> };
type CrmState = Pick<
  Contact,
  "id" | "github_login" | "stage" | "owner_id" | "tags" | "next_follow_up" | "last_touched_at" | "public_email"
>;
const STATE_COLUMNS = "id,github_login,stage,owner_id,tags,next_follow_up,last_touched_at,public_email";

export const devKey = (d: Pick<DevRow, "id" | "login">) => d.login ?? d.id;

async function getJson<T>(path: string): Promise<T> {
  const r = await fetch(`${BASE}/${path}`);
  if (!r.ok) throw new Error("Could not load the developer directory.");
  return (await r.json()) as T;
}

let dir: Promise<Dir> | null = null;
/** Both directory indexes (Canton core + directory, then feed + org) and the compact profile fields. */
export function loadDirectory(): Promise<Dir> {
  dir ??= (async () => {
    const [main, feed, profiles] = await Promise.all([
      getJson<Parameters<typeof parseIndex>[0]>("index.json"),
      getJson<Parameters<typeof parseIndex>[0]>("index-feed.json"),
      getJson<Record<string, Profile>>("profiles.json").catch(() => ({})),
    ]);
    const rows = [...parseIndex(main).rows, ...parseIndex(feed).rows];
    const byKey = new Map<string, DevRow>();
    for (const r of rows) {
      byKey.set(devKey(r).toLowerCase(), r);
      byKey.set(r.id.toLowerCase(), r);
    }
    return { rows, byKey, profiles };
  })().catch((e) => {
    dir = null;
    throw e;
  });
  return dir;
}

/** Every crm_contacts row's CRM fields (only developers the team has worked on). */
export async function loadCrmState(): Promise<Map<string, CrmState>> {
  const out = new Map<string, CrmState>();
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase
      .from("crm_contacts")
      .select(STATE_COLUMNS)
      .order("github_login")
      .range(from, from + 999);
    if (error) throw error;
    for (const r of (data ?? []) as CrmState[]) out.set(r.github_login.toLowerCase(), r);
    if (!data || data.length < 1000) return out;
  }
}

const avatar = (r: DevRow) =>
  r.gid ? `https://avatars.githubusercontent.com/u/${r.gid}?s=80&v=4` : r.login ? `https://github.com/${r.login}.png?size=80` : null;

/** One directory developer as a CRM contact: directory facts plus CRM state when there is any. */
export function toContact(r: DevRow, p: Profile | undefined, s: CrmState | undefined): Contact {
  const key = devKey(r);
  return {
    id: s?.id ?? DRAFT + key,
    created_at: "",
    updated_at: "",
    github_login: key,
    github_id: r.gid,
    name: r.name,
    avatar_url: avatar(r),
    profile_url: githubLink(r.name, r.login),
    company: p?.[0] || null,
    location: p?.[1] || null,
    blog: p?.[2] || null,
    bio: null,
    public_email: s?.public_email ?? null,
    twitter_username: p?.[3] || null,
    followers: 0,
    public_repos: 0,
    github_created_at: null,
    roles: r.commits > 0 ? ["contributor"] : ["org_member"],
    orgs: r.orgs,
    repos: r.repos,
    canton_core: r.scope === "canton_core",
    scope: r.scope,
    contributions: r.commits,
    repo_count: r.repos.length,
    last_activity: r.last,
    contributions_detail: [],
    stage: s?.stage ?? "new",
    owner_id: s?.owner_id ?? null,
    tags: s?.tags ?? [],
    next_follow_up: s?.next_follow_up ?? null,
    last_touched_at: s?.last_touched_at ?? null,
  };
}

/** The whole directory merged with CRM state, in directory order. */
export async function allDirectoryContacts(): Promise<Contact[]> {
  const [d, state] = await Promise.all([loadDirectory(), loadCrmState()]);
  return d.rows.map((r) => toContact(r, d.profiles[r.id], state.get(devKey(r).toLowerCase())));
}

/** Make sure each developer has a crm_contacts row; returns key → real id. */
export async function ensureRows(keys: string[]): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  if (!keys.length) return out;
  const d = await loadDirectory();
  const rows = [...new Set(keys)].map((k) => {
    const r = d.byKey.get(k.toLowerCase());
    if (!r) throw new Error(`${k} isn't in the developer directory.`);
    return { github_login: devKey(r), github_id: r.gid, name: r.name, profile_url: githubLink(r.name, r.login), scope: r.scope };
  });
  for (let i = 0; i < rows.length; i += 500) {
    const batch = rows.slice(i, i + 500);
    const { error } = await supabase.from("crm_contacts").upsert(batch, { onConflict: "github_login", ignoreDuplicates: true });
    if (error) throw error;
    const { data, error: e2 } = await supabase
      .from("crm_contacts")
      .select("id,github_login")
      .in("github_login", batch.map((b) => b.github_login));
    if (e2) throw e2;
    for (const x of data ?? []) out.set(x.github_login.toLowerCase(), x.id);
  }
  return out;
}

/** Swap draft ids for real crm_contacts ids, creating rows where needed. */
export async function realIds(ids: string[]): Promise<string[]> {
  const drafts = ids.filter((i) => i.startsWith(DRAFT)).map((i) => i.slice(DRAFT.length));
  if (!drafts.length) return ids;
  const made = await ensureRows(drafts);
  return ids.map((i) => (i.startsWith(DRAFT) ? made.get(i.slice(DRAFT.length).toLowerCase())! : i));
}

/** One developer's CRM page: directory profile + repositories, and its CRM row (created on first open). */
export async function directoryContact(key: string): Promise<Contact | null> {
  const d = await loadDirectory();
  const r = d.byKey.get(key.toLowerCase());
  if (!r) return null;
  const id = (await ensureRows([devKey(r)])).get(devKey(r).toLowerCase());
  const [{ data, error }, profile] = await Promise.all([
    supabase.from("crm_contacts").select(STATE_COLUMNS).eq("id", id!).maybeSingle(),
    (developerQuery(r.id).queryFn as () => Promise<DevProfile | null>)(),
  ]);
  if (error) throw error;
  const c = toContact(r, d.profiles[r.id], (data ?? undefined) as CrmState | undefined);
  const dev = profile?.dev;
  if (dev) {
    c.company = dev.company ?? c.company;
    c.location = dev.location ?? c.location;
    c.blog = dev.blog ?? c.blog;
    c.twitter_username = dev.x ?? c.twitter_username;
    c.contributions_detail = dev.repos.map(([repo, commits, , , last]) => ({
      repo,
      org: repo.split("/")[0],
      contributions: commits,
      canton_core: r.scope === "canton_core",
      last_activity: last,
    })) as unknown as Contact["contributions_detail"];
  }
  return c;
}

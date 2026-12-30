import { allContacts, teamLabel, type Contact, type Filters, type TeamMember } from "./api";

const COLUMNS = [
  "github_login",
  "name",
  "profile_url",
  "avatar_url",
  "company",
  "blog",
  "location",
  "public_email",
  "twitter_username",
  "roles",
  "orgs",
  "canton_core",
  "scope",
  "contributions",
  "repo_count",
  "last_activity",
  "repos",
  "stage",
  "owner",
  "tags",
  "next_follow_up",
  "last_touched_at",
] as const;

function row(c: Contact, team: TeamMember[] | undefined) {
  return {
    github_login: c.github_login,
    name: c.name,
    profile_url: c.profile_url,
    avatar_url: c.avatar_url,
    company: c.company,
    blog: c.blog,
    location: c.location,
    public_email: c.public_email,
    twitter_username: c.twitter_username,
    roles: c.roles,
    orgs: c.orgs,
    canton_core: c.canton_core,
    scope: c.scope,
    contributions: c.contributions,
    repo_count: c.repo_count,
    last_activity: c.last_activity,
    repos: c.repos,
    stage: c.stage,
    owner: c.owner_id ? teamLabel(team, c.owner_id) : null,
    tags: c.tags,
    next_follow_up: c.next_follow_up,
    last_touched_at: c.last_touched_at,
    contributions_detail: c.contributions_detail,
  };
}

/** Spreadsheets run a cell that starts like a formula; a leading apostrophe makes them show it as text. */
const plain = (v: unknown) =>
  typeof v === "string" && /^[=+\-@\t\r]/.test(v) ? `'${v}` : String(v);

export const cell = (v: unknown) => {
  const s = v == null ? "" : Array.isArray(v) ? v.map(plain).join(";") : plain(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export function toCsv(rows: ReturnType<typeof row>[]) {
  return (
    [COLUMNS.join(","), ...rows.map((r) => COLUMNS.map((k) => cell(r[k])).join(","))].join("\r\n") +
    "\r\n"
  );
}

function download(name: string, body: string, type: string) {
  const url = URL.createObjectURL(new Blob([type.includes("csv") ? "﻿" + body : body], { type }));
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Export every contact matching the filters (no filters = the full developer export). */
export async function exportContacts(
  f: Filters,
  format: "csv" | "json",
  team: TeamMember[] | undefined,
  label = "contacts",
) {
  const rows = (await allContacts(f)).map((c) => row(c, team));
  const stamp = new Date().toISOString().slice(0, 10);
  if (format === "csv")
    download(`canton-${label}-${stamp}.csv`, toCsv(rows), "text/csv;charset=utf-8");
  else
    download(
      `canton-${label}-${stamp}.json`,
      JSON.stringify(
        { exported_at: new Date().toISOString(), filters: f, count: rows.length, developers: rows },
        null,
        1,
      ),
      "application/json",
    );
  return rows.length;
}

export async function exportRows(
  contacts: Contact[],
  format: "csv" | "json",
  team: TeamMember[] | undefined,
  label: string,
) {
  const rows = contacts.map((c) => row(c, team));
  const stamp = new Date().toISOString().slice(0, 10);
  if (format === "csv")
    download(`canton-${label}-${stamp}.csv`, toCsv(rows), "text/csv;charset=utf-8");
  else
    download(
      `canton-${label}-${stamp}.json`,
      JSON.stringify(
        { exported_at: new Date().toISOString(), count: rows.length, developers: rows },
        null,
        1,
      ),
      "application/json",
    );
}

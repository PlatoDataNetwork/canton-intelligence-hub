import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

/**
 * Who can reach the CRM's data, checked through the real API with real sessions. Runs only against a draft's own
 * throwaway database on this machine; anywhere else it is skipped, so it can never touch live accounts.
 */
const env = process.env;
const LOCAL = "http://127.0.0.1:8001";
const service = env["SUPABASE_SERVICE_ROLE_KEY"] ?? "";
const anon = env["SUPABASE_PUBLISHABLE_KEY"] ?? "";
const isDraft = /^http:\/\/(127\.0\.0\.1|localhost):8001\/?$/.test(env["SUPABASE_URL"] ?? "") && !!service && !!anon;

const TABLES = ["crm_team_members", "crm_contacts", "crm_notes", "crm_activities", "crm_tasks", "crm_campaigns", "crm_campaign_members"];
type Who = { id: string; token: string; email: string };

async function call(path: string, key: string, token: string, method = "GET", body?: unknown) {
  const r = await fetch(LOCAL + path, {
    method,
    headers: { apikey: key, Authorization: `Bearer ${token}`, "Content-Type": "application/json", Prefer: "return=representation" },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const text = await r.text();
  return { status: r.status, data: text ? JSON.parse(text) : null };
}
const as = (w: Who | null, path: string, method?: string, body?: unknown) => call(`/rest/v1/${path}`, anon, w?.token ?? anon, method, body);
const root = (path: string, method?: string, body?: unknown) => call(path, service, service, method, body);
const run = randomUUID().slice(0, 8);
const made: string[] = [];

async function account(name: string, confirmed = true) {
  const email = `${name}-${run}@example.com`;
  const password = randomUUID();
  const { data } = await root("/auth/v1/admin/users", "POST", { email, password, email_confirm: confirmed });
  made.push(data.id);
  const s = await call("/auth/v1/token?grant_type=password", anon, anon, "POST", { email, password });
  return { who: { id: data.id, email, token: s.data?.access_token } as Who, signIn: s };
}

describe.skipIf(!isDraft)("CRM access", () => {
  let member: Who, other: Who, admin: Who, contact: string;
  beforeAll(async () => {
    member = (await account("member")).who;
    other = (await account("other")).who;
    admin = (await account("admin")).who;
    await root("/rest/v1/user_roles", "POST", { user_id: admin.id, role: "admin" });
    await root("/rest/v1/crm_team_members", "POST", [
      { email: admin.email, user_id: admin.id, display_name: "Named Admin", role: "admin" },
      { email: `silent-${run}@example.com`, user_id: null, display_name: "Pending", role: "member" },
    ]);
    const c = await as(member, "crm_contacts", "POST", { github_login: `t-${run}`, profile_url: "https://github.com/x" });
    expect(c.status).toBe(201);
    contact = c.data[0].id;
  }, 60_000);
  afterAll(async () => {
    await root(`/rest/v1/crm_contacts?github_login=eq.t-${run}`, "DELETE");
    await root(`/rest/v1/crm_campaigns?name=eq.t-${run}`, "DELETE");
    await root(`/rest/v1/crm_team_members?email=like.*${run}*`, "DELETE");
    for (const id of made) await root(`/auth/v1/admin/users/${id}`, "DELETE");
  });

  it("gives signed-out visitors no table and no function", async () => {
    for (const t of TABLES) expect((await as(null, `${t}?select=*`)).status, t).toBe(401);
    for (const f of ["is_crm_member", "is_crm_admin", "crm_team"]) expect((await as(null, `rpc/${f}`, "POST", {})).status, f).toBe(401);
  });

  it("refuses an unconfirmed account and one that has been removed", async () => {
    expect((await account("unconfirmed", false)).signIn.data.error_code).toBe("email_not_confirmed");
    const { who } = await account("removed");
    expect((await as(who, "rpc/is_crm_member", "POST", {})).data).toBe(true);
    await root(`/auth/v1/admin/users/${who.id}`, "DELETE");
    // The old session token still reads as signed in for up to an hour; it must not open the CRM.
    expect((await as(who, "rpc/is_crm_member", "POST", {})).data).toBe(false);
    expect((await as(who, "crm_contacts?select=id")).data).toEqual([]);
  });

  it("shares records between confirmed accounts", async () => {
    expect((await as(other, `crm_contacts?id=eq.${contact}`)).data).toHaveLength(1);
    const note = await as(member, "crm_notes", "POST", { contact_id: contact, body: "<b>hi</b>" });
    expect(note.data[0]).toMatchObject({ author_id: member.id, body: "<b>hi</b>" });
    expect((await as(other, `crm_notes?id=eq.${note.data[0].id}`, "PATCH", { body: "edited" })).data).toHaveLength(1);
  });

  it("lets only admins add records with someone else's name or none", async () => {
    const rows: [string, object][] = [
      ["crm_notes", { contact_id: contact, body: "x", author_id: null }],
      ["crm_notes", { contact_id: contact, body: "x", author_id: admin.id }],
      ["crm_activities", { contact_id: contact, kind: "note", actor_id: null }],
      ["crm_tasks", { contact_id: contact, title: "x", created_by: null }],
      ["crm_campaigns", { name: `t-${run}`, created_by: null }],
    ];
    for (const [t, row] of rows) {
      expect((await as(member, t, "POST", row)).status, t).toBe(403);
      expect((await as(admin, t, "POST", row)).status, t).toBe(201);
    }
  });

  it("keeps the team list and its emails with admins", async () => {
    expect((await as(member, "crm_team_members?select=email")).data).toEqual([]);
    expect((await as(admin, `crm_team_members?email=like.*${run}*`)).data).toHaveLength(2);
    expect((await as(member, "crm_team_members", "POST", { email: member.email, user_id: member.id, role: "admin" })).status).toBe(403);
    await root("/rest/v1/crm_team_members", "POST", { email: other.email, display_name: "Other" });
    expect((await as(other, "crm_team_members?select=email")).data).toEqual([{ email: other.email }]);
    expect((await as(other, `crm_team_members?email=eq.${other.email}`, "PATCH", { role: "admin" })).data).toEqual([]);
    await root(`/rest/v1/crm_team_members?email=eq.${other.email}`, "DELETE");
  });

  it("never makes a sign-up an admin", async () => {
    expect((await as(member, "rpc/is_crm_admin", "POST", {})).data).toBe(false);
    expect((await as(admin, "rpc/is_crm_admin", "POST", {})).data).toBe(true);
    expect((await as(member, "user_roles", "POST", { user_id: member.id, role: "admin" })).status).toBeGreaterThanOrEqual(400);
  });

  it("lists names only: the team and the caller, not other sign-ups", async () => {
    const team = (await as(member, "rpc/crm_team", "POST", {})).data as { user_id: string; display_name: string | null }[];
    expect(team.find((t) => t.user_id === member.id)?.display_name).toBe(`member-${run}`);
    expect(team.find((t) => t.user_id === admin.id)?.display_name).toBe("Named Admin");
    expect(team.some((t) => t.user_id === other.id)).toBe(false);
    expect(JSON.stringify(team)).not.toContain("@");
  });
});

/* OAuth 2.0 (PKCE) user-context tokens for @CantonSignals. X apps created after Dec 1 2026 have no
   OAuth 1.0a. Tokens live server-side in feed_sync_state (service role only); refresh tokens rotate,
   so each refresh stores the replacement immediately. */
import { createHash, randomBytes } from "node:crypto";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

const db = supabaseAdmin as any;
/** Owned accounts that sign in through the same X app; each keeps its own stored tokens. */
export const X_ACCOUNTS = ["CantonSignals", "infinitisignals"] as const;
export type XAccount = (typeof X_ACCOUNTS)[number];
const keyOf = (a: XAccount) => `x_oauth2_${a.toLowerCase()}`;
export const pickAccount = (v: string | null | undefined): XAccount => X_ACCOUNTS.find((a) => a.toLowerCase() === (v ?? "").toLowerCase()) ?? "CantonSignals";
export const X_SCOPES = "tweet.read tweet.write users.read media.write offline.access";
export const X_ACCOUNT = "CantonSignals";
type Stored = { access?: string | undefined; refresh?: string | undefined; expires?: number | undefined; pending?: { state: string; verifier: string; at: number } | undefined; username?: string | undefined };

const b64u = (b: Buffer) => b.toString("base64url");
/** Each account may have its own X app (OAuth 2.0 Client ID/Secret); @infinitisignals falls back to the shared one. */
const client = (a: XAccount = "CantonSignals") => {
  const own = a === "infinitisignals" && process.env["INFINITISIGNALS_X_CLIENT_ID"];
  const id = own ? process.env["INFINITISIGNALS_X_CLIENT_ID"] : process.env["CANTON_X_CLIENT_ID"];
  const secret = own ? process.env["INFINITISIGNALS_X_CLIENT_SECRET"] : process.env["CANTON_X_CLIENT_SECRET"];
  if (!id) throw new Error("X OAuth 2.0 Client ID is not configured");
  return { id, secret };
};
async function load(a: XAccount): Promise<Stored> { const { data } = await db.from("feed_sync_state").select("value").eq("key", keyOf(a)).maybeSingle(); return (data?.value ?? {}) as Stored; }
const store = (a: XAccount, v: Stored) => db.from("feed_sync_state").upsert({ key: keyOf(a), value: v, updated_at: new Date().toISOString() });

export const xOAuthConfigured = () => !!process.env["CANTON_X_CLIENT_ID"];

export async function startAuthorize(redirectUri: string, account: XAccount = "CantonSignals") {
  const { id } = client(account);
  const state = b64u(randomBytes(24)); const verifier = b64u(randomBytes(48));
  const challenge = b64u(createHash("sha256").update(verifier).digest());
  await store(account, { ...(await load(account)), pending: { state, verifier, at: Date.now() } });
  const q = new URLSearchParams({ response_type: "code", client_id: id, redirect_uri: redirectUri, scope: X_SCOPES, state, code_challenge: challenge, code_challenge_method: "S256" });
  return `https://x.com/i/oauth2/authorize?${q}`;
}

async function token(body: Record<string, string>, a: XAccount) {
  const { id, secret } = client(a);
  const headers: Record<string, string> = { "Content-Type": "application/x-www-form-urlencoded" };
  if (secret) headers["Authorization"] = "Basic " + btoa(`${id}:${secret}`);
  const r = await fetch("https://api.x.com/2/oauth2/token", { method: "POST", headers, body: new URLSearchParams({ ...body, client_id: id }), signal: AbortSignal.timeout(15_000) });
  const raw = await r.text();
  if (!r.ok) throw Object.assign(new Error(`X token [${r.status}] ${raw.slice(0, 300)}`), { status: r.status === 400 ? 401 : r.status });
  return JSON.parse(raw) as { access_token: string; refresh_token?: string; expires_in: number };
}

export async function finishAuthorize(code: string, state: string, redirectUri: string, account: XAccount = "CantonSignals") {
  const cur = await load(account);
  if (!cur.pending || cur.pending.state !== state || Date.now() - cur.pending.at > 15 * 60_000) throw new Error("Sign-in expired or invalid; start again.");
  const t = await token({ grant_type: "authorization_code", code, redirect_uri: redirectUri, code_verifier: cur.pending.verifier }, account);
  const me = await fetch("https://api.x.com/2/users/me", { headers: { Authorization: `Bearer ${t.access_token}` } }).then((r) => r.json()) as { data?: { username?: string } };
  const username = me.data?.username ?? "";
  if (username.toLowerCase() !== account.toLowerCase()) { await store(account, { ...cur, pending: undefined }); throw new Error(`Signed in as @${username || "unknown"}; please sign in as @${account}.`); }
  await store(account, { access: t.access_token, refresh: t.refresh_token, expires: Date.now() + t.expires_in * 1000, username });
  return username;
}

/** Current access token, refreshed (and the rotated refresh token saved) a minute before expiry. */
export async function xBearer(account: XAccount = "CantonSignals"): Promise<string> {
  const cur = await load(account);
  if (!cur.refresh && !cur.access) throw Object.assign(new Error(`@${account} has not signed in`), { status: 401 });
  if (cur.access && (cur.expires ?? 0) > Date.now() + 60_000) return cur.access;
  if (!cur.refresh) throw Object.assign(new Error("X access expired and no refresh token"), { status: 401 });
  const t = await token({ grant_type: "refresh_token", refresh_token: cur.refresh }, account);
  await store(account, { ...cur, access: t.access_token, refresh: t.refresh_token ?? cur.refresh, expires: Date.now() + t.expires_in * 1000 });
  return t.access_token;
}

/** Which account a returning sign-in belongs to, found by its pending state value. */
export async function accountForState(state: string): Promise<XAccount> {
  for (const a of X_ACCOUNTS) if ((await load(a)).pending?.state === state) return a;
  return "CantonSignals";
}

export async function xOAuthStatus(account: XAccount = "CantonSignals") { const c = await load(account); return { connected: !!c.refresh, username: c.username ?? null }; }

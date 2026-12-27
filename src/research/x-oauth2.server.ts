/* OAuth 2.0 (PKCE) user-context tokens for the owned X accounts. X apps created after Dec 1 2026 have no
   OAuth 1.0a. Tokens live server-side in feed_sync_state (service role only); refresh tokens rotate,
   so each refresh stores the replacement immediately.

   Two rules protect a stored sign-in:
   - A failed READ of the sign-in row is an error ("sign-in storage could not be read"), never
     "not signed in", and nothing is written after a failed read.
   - Every WRITE is compare-and-set against the row as read, so a write can never put back an older
     row over one another run has just saved (for example a rotated refresh token). */
import { createHash, randomBytes } from "node:crypto";
import { supabaseStateStore, StateReadError, type StateRow, type StateStore } from "@/lib/server/state-store";

/** Owned accounts that sign in through the same X app; each keeps its own stored tokens. Both stay signed in for posting. */
export const X_ACCOUNTS = ["CantonSignals", "infinitisignals"] as const;
export type XAccount = (typeof X_ACCOUNTS)[number];
const keyOf = (a: XAccount) => `x_oauth2_${a.toLowerCase()}`;
export const pickAccount = (v: string | null | undefined): XAccount => X_ACCOUNTS.find((a) => a.toLowerCase() === (v ?? "").toLowerCase()) ?? "CantonSignals";
export const X_SCOPES = "tweet.read tweet.write users.read media.write offline.access";
export const X_ACCOUNT = "CantonSignals";
export type Stored = { access?: string; refresh?: string; expires?: number; pending?: { state: string; verifier: string; at: number }; username?: string };

/** Thrown when the sign-in row cannot be read. Callers must treat it as "unknown", not "signed out". */
export class XSignInStorageError extends Error {
  status = 503;
  constructor() { super("X sign-in storage could not be read; the stored sign-in was left unchanged."); this.name = "XSignInStorageError"; }
}

export type OAuthDeps = { store: StateStore; fetch: typeof fetch; now: () => number; sleep: (ms: number) => Promise<void> };
const defaults = (): OAuthDeps => ({ store: supabaseStateStore(), fetch: (...a) => fetch(...a), now: Date.now, sleep: (ms) => new Promise((r) => setTimeout(r, ms)) });
const deps = (d?: Partial<OAuthDeps>): OAuthDeps => ({ ...defaults(), ...d });

const b64u = (b: Buffer) => b.toString("base64url");
/** Each account may have its own X app (OAuth 2.0 Client ID/Secret); @infinitisignals falls back to the shared one. */
const client = (a: XAccount = "CantonSignals") => {
  const own = a === "infinitisignals" && process.env["INFINITISIGNALS_X_CLIENT_ID"];
  const id = own ? process.env["INFINITISIGNALS_X_CLIENT_ID"] : process.env["CANTON_X_CLIENT_ID"];
  const secret = own ? process.env["INFINITISIGNALS_X_CLIENT_SECRET"] : process.env["CANTON_X_CLIENT_SECRET"];
  if (!id) throw new Error("X OAuth 2.0 Client ID is not configured");
  return { id, secret };
};

/** Reads the sign-in row, retrying once. Throws XSignInStorageError when both reads fail. */
async function loadRow(a: XAccount, d: OAuthDeps): Promise<StateRow<Stored> | null> {
  for (let attempt = 0; ; attempt++) {
    try { return await d.store.get<Stored>(keyOf(a)); }
    catch (e) {
      if (!(e instanceof StateReadError) || attempt >= 1) throw new XSignInStorageError();
      await d.sleep(400);
    }
  }
}
const valueOf = (row: StateRow<Stored> | null): Stored => (row?.value && typeof row.value === "object" ? row.value : {});

/** Applies `change` to the latest row with compare-and-set, re-reading and re-applying when another writer got in first. */
async function update(a: XAccount, d: OAuthDeps, row: StateRow<Stored> | null, change: (cur: Stored) => Stored): Promise<void> {
  let cur = row;
  for (let attempt = 0; attempt < 4; attempt++) {
    const saved = await d.store.cas(keyOf(a), change(valueOf(cur)), cur?.updatedAt ?? null);
    if (saved) return;
    cur = await loadRow(a, d);
  }
  throw new Error("X sign-in is being changed by another request; try again.");
}

export const xOAuthConfigured = () => !!process.env["CANTON_X_CLIENT_ID"];

export async function startAuthorize(redirectUri: string, account: XAccount = "CantonSignals", d0?: Partial<OAuthDeps>) {
  const d = deps(d0);
  const { id } = client(account);
  const state = b64u(randomBytes(24)); const verifier = b64u(randomBytes(48));
  const challenge = b64u(createHash("sha256").update(verifier).digest());
  // Only the pending sign-in is added; access and refresh tokens already stored are kept as they are.
  const row = await loadRow(account, d);
  await update(account, d, row, (cur) => ({ ...cur, pending: { state, verifier, at: d.now() } }));
  const q = new URLSearchParams({ response_type: "code", client_id: id, redirect_uri: redirectUri, scope: X_SCOPES, state, code_challenge: challenge, code_challenge_method: "S256" });
  return `https://x.com/i/oauth2/authorize?${q}`;
}

async function token(body: Record<string, string>, a: XAccount, d: OAuthDeps) {
  const { id, secret } = client(a);
  const headers: Record<string, string> = { "Content-Type": "application/x-www-form-urlencoded" };
  if (secret) headers["Authorization"] = "Basic " + btoa(`${id}:${secret}`);
  const r = await d.fetch("https://api.x.com/2/oauth2/token", { method: "POST", headers, body: new URLSearchParams({ ...body, client_id: id }), signal: AbortSignal.timeout(15_000) });
  const raw = await r.text();
  if (!r.ok) throw Object.assign(new Error(`X token [${r.status}] ${raw.slice(0, 300).replace(/[A-Za-z0-9_-]{30,}/g, "[redacted]")}`), { status: r.status === 400 ? 401 : r.status });
  return JSON.parse(raw) as { access_token: string; refresh_token?: string; expires_in: number };
}

export async function finishAuthorize(code: string, state: string, redirectUri: string, account: XAccount = "CantonSignals", d0?: Partial<OAuthDeps>) {
  const d = deps(d0);
  const row = await loadRow(account, d);
  const cur = valueOf(row);
  if (!cur.pending || cur.pending.state !== state || d.now() - cur.pending.at > 15 * 60_000) throw new Error("Sign-in expired or invalid; start again.");
  const t = await token({ grant_type: "authorization_code", code, redirect_uri: redirectUri, code_verifier: cur.pending.verifier }, account, d);
  const me = await d.fetch("https://api.x.com/2/users/me", { headers: { Authorization: `Bearer ${t.access_token}` } }).then((r) => r.json()) as { data?: { username?: string } };
  const username = me.data?.username ?? "";
  if (username.toLowerCase() !== account.toLowerCase()) {
    await update(account, d, row, ({ pending: _p, ...rest }) => rest);
    throw new Error(`Signed in as @${username || "unknown"}; please sign in as @${account}.`);
  }
  await update(account, d, row, () => ({ access: t.access_token, ...(t.refresh_token ? { refresh: t.refresh_token } : {}), expires: d.now() + t.expires_in * 1000, username }));
  return username;
}

const fresh = (s: Stored, now: number) => !!s.access && (s.expires ?? 0) > now + 60_000;

/**
 * Current access token, refreshed (and the rotated refresh token saved) a minute before expiry.
 * Refresh tokens rotate, so two runs refreshing at once race: the loser's refresh fails (its token was
 * already used) or its save loses the compare-and-set. Either way it re-reads the row and uses the
 * access token the winner has just saved.
 */
export async function xBearer(account: XAccount = "CantonSignals", d0?: Partial<OAuthDeps>): Promise<string> {
  const d = deps(d0);
  const row = await loadRow(account, d);
  const cur = valueOf(row);
  if (!cur.refresh && !cur.access) throw Object.assign(new Error(`@${account} has not signed in`), { status: 401 });
  if (fresh(cur, d.now())) return cur.access!;
  if (!cur.refresh) throw Object.assign(new Error("X access expired and no refresh token"), { status: 401 });
  const refreshToken: string = cur.refresh;
  const newer = async () => {
    for (const wait of [0, 1500]) {
      if (wait) await d.sleep(wait);
      const latest = valueOf(await loadRow(account, d));
      if (latest.access && latest.access !== cur.access && fresh(latest, d.now())) return latest.access;
    }
    return null;
  };
  let t: Awaited<ReturnType<typeof token>>;
  try { t = await token({ grant_type: "refresh_token", refresh_token: refreshToken }, account, d); }
  catch (e) {
    const other = await newer();
    if (other) return other;
    throw e;
  }
  const expires = d.now() + t.expires_in * 1000;
  const saved = await d.store.cas(keyOf(account), { ...cur, access: t.access_token, refresh: t.refresh_token ?? refreshToken, expires }, row?.updatedAt ?? null);
  if (!saved) {
    // Someone else wrote first. Keep whatever they saved (a pending sign-in, or a newer token) and add ours only if theirs is not a fresh token.
    const latestRow = await loadRow(account, d);
    const latest = valueOf(latestRow);
    if (latest.access && latest.access !== cur.access && fresh(latest, d.now())) return latest.access;
    await update(account, d, latestRow, (v) => ({ ...v, access: t.access_token, refresh: t.refresh_token ?? v.refresh ?? refreshToken, expires }));
  }
  return t.access_token;
}

/** Which account a returning sign-in belongs to, found by its pending state value. */
export async function accountForState(state: string, d0?: Partial<OAuthDeps>): Promise<XAccount> {
  const d = deps(d0);
  for (const a of X_ACCOUNTS) if (valueOf(await loadRow(a, d)).pending?.state === state) return a;
  return "CantonSignals";
}

export async function xOAuthStatus(account: XAccount = "CantonSignals", d0?: Partial<OAuthDeps>) {
  const c = valueOf(await loadRow(account, deps(d0)));
  return { connected: !!c.refresh, username: c.username ?? null };
}

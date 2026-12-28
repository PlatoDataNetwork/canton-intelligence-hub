/** What an emailed one-time link (password reset, or first-time setup) carried in its address. */
export type RecoveryLink = { kind: "tokens"; access_token: string; refresh_token: string } | { kind: "expired" } | { kind: "none" };

/** First-time setup arrives as "signup" for a new address and "magiclink" for one that already has an account. */
const LINK_TYPES = new Set(["recovery", "magiclink", "signup"]);

export function parseRecovery(hash: string): RecoveryLink {
  const p = new URLSearchParams(hash.replace(/^#/, ""));
  if (p.get("error") || p.get("error_code")) return { kind: "expired" };
  const access_token = p.get("access_token"), refresh_token = p.get("refresh_token");
  return LINK_TYPES.has(p.get("type") ?? "") && access_token && refresh_token ? { kind: "tokens", access_token, refresh_token } : { kind: "none" };
}

let taken: RecoveryLink | null = null;
/**
 * Reads the link once and removes it from the address bar and history at once, before the sign-in
 * client starts, so the token never stays in an address that could be copied, shared or recorded.
 */
export function takeRecovery(): RecoveryLink {
  if (taken) return taken;
  taken = parseRecovery(window.location.hash);
  if (window.location.hash) window.history.replaceState(window.history.state, "", window.location.pathname);
  return taken;
}

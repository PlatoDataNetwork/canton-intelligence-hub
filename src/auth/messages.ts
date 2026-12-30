import type { AuthError } from "@supabase/supabase-js";

export const isOffline = (e: AuthError) => e.name === "AuthRetryableFetchError";

/** A refusal from the sign-in service, in words a visitor can act on. */
export function authMessage(e: AuthError): string {
  if (isOffline(e)) return "Sign-in couldn't be reached. Check your connection and try again.";
  switch (e.code) {
    case "invalid_credentials":
      return "That email and password don't match an account.";
    case "otp_expired":
      return "That code is wrong or has expired. Check it, or send a new one.";
    case "over_email_send_rate_limit":
    case "over_request_rate_limit":
      return "Too many attempts just now. Wait a minute, then try again.";
    case "weak_password":
      return "That password is too easy to guess or has appeared in a data leak. Choose a different one.";
    case "same_password":
      return "That's your current password. Choose a different one.";
    case "email_address_invalid":
      return "That email address can't be used. Check it and try again.";
    case "signup_disabled":
      return "New accounts are closed at the moment.";
    default:
      return "That didn't work. Try again in a moment.";
  }
}

/** Reads what an emailed link brought back in the address, before the sign-in library clears it. */
export function readLink(hash: string): { recovery: boolean; problem: string | null } {
  const p = new URLSearchParams(hash.replace(/^#/, ""));
  return {
    recovery: p.get("type") === "recovery",
    problem: p.has("error") ? "That link has expired or was already used. Request a new one." : null,
  };
}

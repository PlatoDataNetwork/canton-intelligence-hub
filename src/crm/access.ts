import { supabase } from "@/integrations/supabase/client";

/** "in": may use the CRM. "out": no usable session. "unconfirmed": signed in, email not confirmed yet. */
export type CrmAccess = "in" | "out" | "unconfirmed";

/** The last token the database accepted, so moving between CRM pages doesn't ask again. */
let accepted: string | null = null;

/** Drops this browser's session only; other devices stay signed in. */
export const endSession = () => supabase.auth.signOut({ scope: "local" });

/** Asks the database, not the browser, whether this session may open the CRM. Throws when it can't be reached. */
export async function crmAccess(): Promise<CrmAccess> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) return "out";
  if (token === accepted) return "in";
  const { data: member, error, status } = await supabase.rpc("is_crm_member");
  if (error && status !== 401) throw new Error("Your sign-in couldn't be checked. Check your connection and try again.");
  if (!error && member === true) {
    accepted = token;
    return "in";
  }
  // Refused: either the session has ended or been revoked, or the account isn't confirmed.
  const { data: who, error: gone } = await supabase.auth.getUser();
  if (who.user && !error) return "unconfirmed";
  if (gone && gone.name === "AuthRetryableFetchError")
    throw new Error("Your sign-in couldn't be checked. Check your connection and try again.");
  await endSession();
  return "out";
}

export async function crmAdmin(): Promise<boolean> {
  const { data, error } = await supabase.rpc("is_crm_admin");
  return !error && data === true;
}

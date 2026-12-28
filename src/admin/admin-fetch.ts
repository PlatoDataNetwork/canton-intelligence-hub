/** Reads one of this site's own administrator endpoints with the signed-in account's token in the header. */
export async function adminFetch(path: `/api/public/${string}`, init: RequestInit = {}): Promise<Response> {
  const { supabase } = await import("@/integrations/supabase/client");
  const { data } = await supabase.auth.getSession();
  const headers = new Headers(init.headers);
  if (data.session) headers.set("Authorization", `Bearer ${data.session.access_token}`);
  return fetch(path, { ...init, headers, cache: "no-store" });
}

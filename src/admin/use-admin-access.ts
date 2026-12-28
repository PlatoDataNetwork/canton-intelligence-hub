import { useCallback, useEffect, useState } from "react";

export type AdminStatus = "loading" | "signed-out" | "denied" | "admin" | "error";
type Account = { id: string; email: string };

/**
 * Who is signed in and whether the account holds the admin role. It only decides what is shown:
 * the server checks the token and the role again for every administrator read (admin.server.ts).
 */
export function useAdminAccess(): { status: AdminStatus; email: string | null; recheck: () => void } {
  const [account, setAccount] = useState<Account | null | undefined>(undefined);
  const [role, setRole] = useState<{ id: string; status: AdminStatus } | null>(null);
  const [round, setRound] = useState(0);
  const recheck = useCallback(() => { setRole(null); setRound((n) => n + 1); }, []);

  useEffect(() => {
    let live = true;
    let stop = () => {};
    const show = (user: { id: string; email?: string | undefined } | null | undefined) => {
      if (live) setAccount((old) => (!user ? null : old?.id === user.id ? old : { id: user.id, email: user.email ?? "" }));
    };
    void import("@/integrations/supabase/client").then(async ({ supabase }) => {
      if (!live) return;
      const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => show(session?.user));
      stop = () => sub.subscription.unsubscribe();
      const { data } = await supabase.auth.getSession();
      show(data.session?.user);
    }).catch(() => { if (live) setAccount(null); });
    return () => { live = false; stop(); };
  }, []);

  const id = account?.id;
  useEffect(() => {
    if (!id) return;
    let live = true;
    void import("@/integrations/supabase/client")
      .then(({ supabase }) => supabase.rpc("has_role", { _user_id: id, _role: "admin" }))
      .then(({ data, error }) => { if (live) setRole({ id, status: error ? "error" : data === true ? "admin" : "denied" }); })
      .catch(() => { if (live) setRole({ id, status: "error" }); });
    return () => { live = false; };
  }, [id, round]);

  const status: AdminStatus = account === undefined ? "loading" : !account ? "signed-out" : role?.id === account.id ? role.status : "loading";
  return { status, email: account?.email ?? null, recheck };
}

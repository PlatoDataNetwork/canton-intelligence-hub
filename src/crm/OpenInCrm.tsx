import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";

/** On a /developers profile: a link to the same developer in the CRM, shown only to signed-in CRM members. */
export function OpenInCrm({ crmKey, className }: { crmKey: string; className?: string }) {
  const [member, setMember] = useState(false);
  useEffect(() => {
    let live = true;
    supabase.auth.getSession().then(async ({ data }) => {
      if (!data.session) return;
      const { data: ok } = await supabase.rpc("is_crm_member");
      if (live) setMember(ok === true);
    });
    return () => {
      live = false;
    };
  }, []);
  if (!member) return null;
  return (
    <Link to="/crm/contacts/$login" params={{ login: crmKey }} className={className}>
      Open in CRM →
    </Link>
  );
}

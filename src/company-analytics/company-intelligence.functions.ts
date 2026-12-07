import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { validCidr } from "./ip-math";
import type { CompanyIntelligenceData } from "./types";

async function assertAdmin(db: SupabaseClient, userId: string) {
  const { data, error } = await db.rpc("has_role", { _user_id: userId, _role: "admin" });
  if (error || !data) throw new Error("Administrator access required");
}

// Public read: the owner chose to make this dashboard viewable without sign-in.
export const getCompanyIntelligence = createServerFn({ method: "GET" })
  .handler(async (): Promise<CompanyIntelligenceData> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const context = { supabase: supabaseAdmin };
    const since = new Date(Date.now() - 30 * 86_400_000).toISOString();
    const [events, networks] = await Promise.all([
      context.supabase.from("company_analytics_events").select("id,session_key,network_prefix,event_type,path,target,referrer_host,utm_source,utm_medium,utm_campaign,company_slug,attribution_confidence,organization,asn,occurred_at,expires_at").gte("occurred_at", since).order("occurred_at", { ascending: false }).limit(10000),
      context.supabase.from("company_ip_registry").select("id,company_slug,cidr,label,source,notes,active,verified_at,created_at").order("created_at", { ascending: false }).limit(5000),
    ]);
    if (events.error) throw new Error("Company activity could not be read");
    if (networks.error) throw new Error("Company networks could not be read");
    return { generatedAt: new Date().toISOString(), retentionDays: 30, events: events.data, networks: networks.data } as CompanyIntelligenceData;
  });

const networkInput = z.object({
  companySlug: z.string().regex(/^[a-z0-9][a-z0-9-]{0,119}$/),
  cidr: z.string().max(64).refine(validCidr, "Enter a valid IPv4 or IPv6 CIDR range"),
  label: z.string().trim().min(2).max(120),
  source: z.string().trim().min(2).max(240),
  notes: z.string().trim().max(1000).optional(),
});

export const addCompanyNetwork = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => networkInput.parse(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { error } = await context.supabase.from("company_ip_registry").upsert({
      company_slug: data.companySlug,
      cidr: data.cidr,
      label: data.label,
      source: data.source,
      notes: data.notes || null,
      active: true,
      verified_at: new Date().toISOString(),
      created_by: context.userId,
      updated_at: new Date().toISOString(),
    }, { onConflict: "company_slug,cidr" });
    if (error) throw new Error("The verified company network could not be saved");
    return { saved: true };
  });

export const setCompanyNetworkActive = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ id: z.uuid(), active: z.boolean() }).parse(input))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    const { error } = await context.supabase.from("company_ip_registry").update({ active: data.active, updated_at: new Date().toISOString() }).eq("id", data.id);
    if (error) throw new Error("The company network could not be updated");
    return { saved: true };
  });

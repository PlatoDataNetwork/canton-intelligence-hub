import { createHmac } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { bestVerifiedMatch, formatIp, isPublicIp, matchRegistryOrganization, networkPrefix, parseIp, type RegistryMatch } from "./ip-math";

export type CompanyEventInput = {
  eventId: string;
  sessionId: string;
  type: "page_view" | "download" | "outbound_click";
  path: string;
  target?: string;
  referrerHost?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
};

type Observation = { organization: string | null; asn: number | null; source: string };
type RipeRecord = { key?: string; value?: string };
type RipeReply = { data?: { records?: RipeRecord[][]; irr_records?: RipeRecord[][] } };

function cleanText(value: unknown, max = 180): string | null {
  return typeof value === "string" && value.trim() ? value.trim().slice(0, max) : null;
}

function parseAsn(value: string | undefined): number | null {
  const match = value?.match(/AS\s*(\d{1,10})/i) ?? value?.match(/^(\d{1,10})$/);
  return match?.[1] ? Number(match[1]) : null;
}

function parseRipe(reply: RipeReply): Observation {
  const groups = (reply.data?.records ?? []).filter((group) => !group.some((entry) => /abuse/i.test(entry.key ?? "")));
  const entries = [...groups.flat(), ...(reply.data?.irr_records ?? []).flat()];
  const value = (...keys: string[]) => entries.find((entry) => keys.includes((entry.key ?? "").toLowerCase()) && entry.value?.trim())?.value;
  const organization = cleanText(value("organization", "orgname", "org-name", "netname", "descr"));
  const asn = parseAsn(value("originas", "origin", "origin-as"));
  return { organization, asn, source: "RIPE WHOIS" };
}

async function registryMatches(origin: string): Promise<RegistryMatch[]> {
  try {
    const response = await fetch(new URL("/canton/data/registry.json", origin), { signal: AbortSignal.timeout(4000) });
    if (!response.ok) return [];
    const payload = await response.json() as { projects?: Array<{ id?: string; name?: string; facts?: Record<string, { value?: string }> }> };
    return (payload.projects ?? []).flatMap((project) => {
      if (!project.id || !project.name) return [];
      const legal = project.facts?.["Legal Name"]?.value;
      return [{ id: project.id, name: project.name, ...(legal ? { aliases: [legal] } : {}) }];
    });
  } catch {
    return [];
  }
}

async function observeNetwork(db: SupabaseClient, ip: string, prefix: string): Promise<Observation> {
  const cached = await db.from("company_network_observations").select("organization,asn,source").eq("network_prefix", prefix).gt("expires_at", new Date().toISOString()).maybeSingle();
  if (cached.data) return cached.data;
  let observation: Observation = { organization: null, asn: null, source: "RIPE WHOIS unavailable" };
  let expiryHours = 1;
  try {
    const response = await fetch(`https://stat.ripe.net/data/whois/data.json?resource=${encodeURIComponent(ip)}`, {
      headers: { Accept: "application/json" }, signal: AbortSignal.timeout(5000), redirect: "follow",
    });
    if (response.ok) {
      observation = parseRipe(await response.json() as RipeReply);
      expiryHours = 24 * 7;
    }
  } catch {
    // A failed organization lookup leaves the event unattributed; no raw IP is logged.
  }
  await db.from("company_network_observations").upsert({
    network_prefix: prefix,
    organization: observation.organization,
    asn: observation.asn,
    source: observation.source,
    observed_at: new Date().toISOString(),
    expires_at: new Date(Date.now() + expiryHours * 3_600_000).toISOString(),
  });
  return observation;
}

async function attribute(db: SupabaseClient, ip: string, prefix: string, origin: string) {
  const networks = await db.from("company_ip_registry").select("company_slug,cidr").eq("active", true).limit(5000);
  const verified = bestVerifiedMatch(ip, networks.data ?? []);
  if (verified) return { companySlug: verified.company_slug, confidence: "verified_network" as const, organization: null, asn: null };
  if (!isPublicIp(ip)) return { companySlug: null, confidence: "unattributed" as const, organization: null, asn: null };
  const observation = await observeNetwork(db, ip, prefix);
  if (!observation.organization) return { companySlug: null, confidence: "unattributed" as const, ...observation };
  const match = matchRegistryOrganization(observation.organization, await registryMatches(origin));
  return {
    companySlug: match?.id ?? null,
    confidence: match ? "organization_hint" as const : "unattributed" as const,
    ...observation,
  };
}

export async function recordCompanyEvent(db: SupabaseClient, ip: string, input: CompanyEventInput, origin: string) {
  const parsedIp = parseIp(ip);
  if (!parsedIp) return { status: 400 as const };
  const normalizedIp = formatIp(parsedIp);
  const prefix = networkPrefix(normalizedIp);
  const salt = process.env["COMPANY_ANALYTICS_IP_SALT"];
  if (!prefix) return { status: 400 as const };
  // Without the hashing secret (the canton.w3ai.io mirror has none) nothing is stored, and the visit
  // is acknowledged quietly instead of failing every page view in the browser console.
  if (!salt) return { status: 204 as const };
  const ipHash = createHmac("sha256", salt).update(normalizedIp).digest("hex");
  const since = new Date(Date.now() - 60_000).toISOString();
  const recent = await db.from("company_analytics_events").select("id", { count: "exact", head: true }).eq("ip_hash", ipHash).gte("occurred_at", since);
  if ((recent.count ?? 0) >= 60) return { status: 429 as const };

  const match = await attribute(db, normalizedIp, prefix, origin);
  const inserted = await db.from("company_analytics_events").insert({
    client_event_id: input.eventId,
    session_key: input.sessionId,
    ip_hash: ipHash,
    network_prefix: prefix,
    event_type: input.type,
    path: input.path,
    target: input.target ?? null,
    referrer_host: input.referrerHost ?? null,
    utm_source: input.utmSource ?? null,
    utm_medium: input.utmMedium ?? null,
    utm_campaign: input.utmCampaign ?? null,
    company_slug: match.companySlug,
    attribution_confidence: match.confidence,
    organization: match.organization,
    asn: match.asn,
  });
  if (inserted.error && inserted.error.code !== "23505") return { status: 500 as const };
  return { status: 202 as const };
}

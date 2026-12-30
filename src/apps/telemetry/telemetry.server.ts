import { createClient } from "@supabase/supabase-js";
import { forwardIfExternal } from "@/lib/public-api/core";
import { RANGES, parseRange, type Dataset, type Telemetry, type Usage } from "./types";

const answer = (status: number, body: unknown) => Response.json(body, { status, headers: { "Cache-Control": "private, no-store", Vary: "Authorization" } });
const refuse = (status: number, code: string, message: string) => answer(status, { error: { code, message } });

/** The caller's own session, asked of the database: the same rule that opens the CRM. Anything unclear is a refusal. */
async function memberCheck(token: string): Promise<"in" | "out" | "unconfirmed" | "error"> {
  const url = process.env["SUPABASE_URL"], key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) return "error";
  const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false }, global: { headers: { Authorization: `Bearer ${token}` } } });
  const { data: who, error: gone } = await db.auth.getUser(token);
  if (gone || !who.user) return gone?.name === "AuthRetryableFetchError" ? "error" : "out";
  const { data, error } = await db.rpc("is_crm_member");
  return error ? "error" : data === true ? "in" : "unconfirmed";
}

export async function handleTelemetry(request: Request): Promise<Response> {
  const token = request.headers.get("authorization")?.match(/^Bearer\s+(\S+)$/i)?.[1];
  if (!token) return refuse(401, "sign_in_required", "Sign in to see API telemetry.");
  const forwarded = await forwardIfExternal(request).catch(() => refuse(503, "unavailable", "API telemetry is not answering right now."));
  if (forwarded) return forwarded;
  const access = await memberCheck(token).catch(() => "error" as const);
  if (access === "out") return refuse(401, "sign_in_required", "Your sign-in has ended. Sign in again.");
  if (access === "unconfirmed") return refuse(403, "email_not_confirmed", "Confirm your email first.");
  if (access !== "in") return refuse(503, "unavailable", "Your sign-in could not be checked. Try again in a moment.");

  const range = parseRange(new URL(request.url).searchParams.get("range"));
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  const [usage, datasets] = await Promise.all([db.rpc("api_telemetry", { _hours: RANGES[range] }), readDatasets()]);
  if (usage.error || !usage.data) {
    console.error("API telemetry read failed", usage.error?.message ?? "no data");
    return refuse(503, "unavailable", "The request log could not be read. Try again in a moment.");
  }
  return answer(200, { range, generated_at: new Date().toISOString(), usage: usage.data as unknown as Usage, datasets } satisfies Telemetry);
}

/** Real row counts and newest dates for what V2 serves, each read on its own so one failure hides only itself. */
async function readDatasets(): Promise<Dataset[]> {
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  type Read = () => Promise<{ records: number | null; updated: string | null }>;
  const table = (name: "feed_items" | "github_owner_snapshots" | "github_repo_snapshots" | "calendar_source_snapshots" | "cip_market_snapshots", stamp: string): Read => async () => {
    const [n, last] = await Promise.all([
      db.from(name).select("*", { count: "exact", head: true }),
      db.from(name).select(stamp).not(stamp, "is", null).order(stamp, { ascending: false }).limit(1).maybeSingle(),
    ]);
    if (n.error || last.error) throw new Error(name);
    return { records: n.count, updated: ((last.data as unknown as Record<string, string> | null)?.[stamp]) ?? null };
  };
  const articles: Read = async () => {
    const [n, last] = await Promise.all([
      db.from("feed_articles").select("*", { count: "exact", head: true }).eq("status", "ok"),
      db.from("feed_articles").select("updated_at").eq("status", "ok").order("updated_at", { ascending: false }).limit(1).maybeSingle(),
    ]);
    if (n.error || last.error) throw new Error("feed_articles");
    return { records: n.count, updated: last.data?.updated_at ?? null };
  };
  const projects: Read = async () => {
    const { refreshDirectory } = await import("@/lib/public-api/live-snapshot.server");
    await refreshDirectory();
    const { datasetMetadata, SNAPSHOT_AT } = await import("@/lib/public-api/data");
    return { records: datasetMetadata().records.projects, updated: SNAPSHOT_AT };
  };
  const list: [string, string, Read][] = [
    ["Signals", "Feed rows, GitHub activity included", table("feed_items", "fetched_at")],
    ["Signal articles", "Stories with a finished article", articles],
    ["Registry projects", "Dated by the last successful directory check", projects],
    ["GitHub accounts", "Stored account figures", table("github_owner_snapshots", "fetched_at")],
    ["GitHub repositories", "Stored repository figures", table("github_repo_snapshots", "fetched_at")],
    ["Calendar sources", "Official event calendars read", table("calendar_source_snapshots", "last_success_at")],
    ["CIPX daily snapshots", "One market snapshot per day", table("cip_market_snapshots", "captured_at")],
  ];
  return Promise.all(list.map(async ([name, about, read]) => {
    try { return { name, about, ...(await read()) }; } catch { return { name, about, records: null, updated: null }; }
  }));
}

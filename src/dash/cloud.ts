/* Dashboard data from Lovable Cloud: table public.dashboard_docs (collection, id, data jsonb). The table
   is defined in supabase/migrations/20261016000000_dashboard_docs.sql (Lovable creates it through its own
   drizzle/ migrations; supabase/migrations/ holds schema only) and its rows come from supabase/seed/,
   made by scripts/cloud-seed-sql.mjs. Until Cloud is connected (no env vars) or while the table is empty,
   the dashboard keeps the bundled snapshot in src/dashboard.data.json. */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import { COLLECTIONS } from "./schema";
import type { Data } from "./types";

export type Row = { collection: string; id: string; data: Record<string, unknown> };

let client: SupabaseClient | null | undefined;

function cloud() {
  if (client === undefined) {
    const url = import.meta.env["VITE_SUPABASE_URL"] as string | undefined;
    const key = import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"] as string | undefined;
    client = url && key ? createClient(url, key, { auth: { persistSession: false } }) : null;
  }
  return client;
}

/**
 * Where the page's data stands:
 * - "off": Cloud not connected (no env vars). Snapshot, silently.
 * - "missing": connected, but public.dashboard_docs does not exist yet. A setup state, not a failure:
 *   Lovable runs its own drizzle migrations, not supabase/migrations/, so pushing creates nothing
 *   (new-dashboard step 5). Snapshot, silently.
 * - "empty": the table exists with no rows (the seed was not applied). Snapshot, with a banner.
 * - "live": rows loaded.
 * - "error": the table exists and the read failed. Snapshot, with a banner.
 */
export type CloudState = "off" | "missing" | "empty" | "live" | "error";

/** PostgREST PGRST205 ("Could not find the table") or Postgres 42P01 (undefined table). */
export function isMissingTable(e: { code?: string; message?: string } | null | undefined) {
  if (!e) return false;
  return (
    e.code === "PGRST205" ||
    e.code === "42P01" ||
    /could not find the table|relation .* does not exist/i.test(e.message || "")
  );
}

/** Every document, grouped by collection, and the state that explains where the data came from. */
export async function loadCloudData(): Promise<{ state: CloudState; data: Data | null; rows?: Row[] }> {
  const db = cloud();
  if (!db) return { state: "off", data: null };
  const { data, error } = await db
    .from("dashboard_docs")
    .select("collection, id, data")
    .limit(5000);
  if (error) {
    if (isMissingTable(error)) return { state: "missing", data: null };
    throw error;
  }
  const rows = (data || []) as Row[];
  return rows.length ? { state: "live", data: rowsToData(rows), rows } : { state: "empty", data: null };
}

/** Rows back into the collections the dashboard reads; a document id lives in its own column. */
export function rowsToData(rows: Row[]): Data {
  const out = Object.fromEntries(COLLECTIONS.map((c) => [c, [] as unknown[]])) as unknown as Record<
    string,
    unknown[]
  >;
  for (const r of rows) (out[r.collection] ||= []).push({ ...r.data, id: r.id });
  return out as unknown as Data;
}

/** Calls onChange whenever a row is added, changed or removed. Returns the unsubscribe. */
export function watchCloudData(onChange: () => void) {
  const db = cloud();
  if (!db) return () => {};
  // A channel name of its own: two subscriptions under one name (a remount, React's development
  // double-mount, two dashboards in one page) make the second throw "cannot add postgres_changes
  // callbacks after subscribe()", since removing the first is asynchronous.
  const ch = db
    .channel(`dashboard_docs:${Math.random().toString(36).slice(2)}`)
    .on("postgres_changes", { event: "*", schema: "public", table: "dashboard_docs" }, onChange)
    .subscribe();
  return () => {
    void db.removeChannel(ch);
  };
}

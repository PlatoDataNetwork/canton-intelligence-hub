import { createClient } from "@supabase/supabase-js";
import { loadBotric, readBotricForHost, type BotricBundle } from "./botric.server";
import { isSnapshotUsable } from "./snapshot-age";

const SOURCE = "botric";

/* Public reader: works on every host (including the external live domain) with the
   publishable configuration; RLS allows read-only access to the saved snapshot. */
async function readStoredSnapshot(): Promise<BotricBundle | null> {
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"] || import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"];
  const url = process.env["SUPABASE_URL"] || import.meta.env["VITE_SUPABASE_URL"];
  if (!key || !url) return null;
  const db = createClient(url, key, { auth: { persistSession: false }, global: { fetch: (input, init) => {
    const headers = new Headers(init?.headers);
    if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) headers.delete("Authorization");
    headers.set("apikey", key);
    return fetch(input, { ...init, headers });
  } } });
  const { data, error } = await db.from("analytics_snapshots").select("data").eq("source", SOURCE).maybeSingle();
  if (error) { console.error("Analytics snapshot read failed", error.message); return null; }
  return (data?.data as unknown as BotricBundle) ?? null;
}

async function saveSnapshot(bundle: BotricBundle | null, failure: string | null) {
  if (!process.env["SUPABASE_SERVICE_ROLE_KEY"]) return;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const now = new Date().toISOString();
  if (bundle) {
    const { error } = await supabaseAdmin.from("analytics_snapshots").upsert({
      source: SOURCE, data: bundle as never, fetched_at: bundle.fetchedAt, attempted_at: now, last_error: failure,
    });
    if (error) throw new Error(`Analytics snapshot save failed: ${error.message}`);
  } else {
    // Keep the last good data; only record that today's attempt failed.
    await supabaseAdmin.from("analytics_snapshots").update({ attempted_at: now, last_error: failure }).eq("source", SOURCE);
  }
}

/* Daily job: pull everything from Botric once and store it. Partial pulls never
   replace a complete saved snapshot. */
export async function refreshAnalyticsSnapshot() {
  try {
    const bundle = await loadBotric({ fresh: true });
    if (bundle.errors.length) {
      const existing = await readStoredSnapshot();
      if (existing && !existing.errors?.length) {
        await saveSnapshot(null, `Partial pull: ${bundle.errors.slice(0, 5).join("; ")}`);
        return { saved: false, fetchedAt: existing.fetchedAt, errors: bundle.errors.length };
      }
    }
    await saveSnapshot(bundle, bundle.errors.length ? bundle.errors.slice(0, 5).join("; ") : null);
    return { saved: true, fetchedAt: bundle.fetchedAt, errors: bundle.errors.length };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    await saveSnapshot(null, message).catch(() => undefined);
    throw error;
  }
}

/* Page reader: serve the stored daily snapshot; only pull live when nothing usable is saved. */
export async function readAnalytics(): Promise<BotricBundle> {
  const stored = await readStoredSnapshot();
  if (stored && isSnapshotUsable(stored.fetchedAt, Date.now())) return stored;
  try {
    const live = await readBotricForHost();
    if (!live.errors.length) await saveSnapshot(live, null).catch((e) => console.error(String(e)));
    return live;
  } catch (error) {
    if (stored) return stored; // older saved data beats an empty page
    throw error;
  }
}

export const MANUAL_REFRESH_COOLDOWN_MS = 10 * 60_000;

/* "Refresh now" from the public page: limited to one pull per cooldown window
   (checked against the last attempt) so visitors cannot hammer Botric. */
export async function manualRefreshAnalytics(): Promise<{ ok: boolean; message: string; fetchedAt?: string }> {
  if (!process.env["SUPABASE_SERVICE_ROLE_KEY"]) return { ok: false, message: "Refreshing isn't available on this site yet." };
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin.from("analytics_snapshots").select("attempted_at").eq("source", SOURCE).maybeSingle();
  const last = data?.attempted_at ? Date.parse(data.attempted_at) : 0;
  const wait = last + MANUAL_REFRESH_COOLDOWN_MS - Date.now();
  if (wait > 0) return { ok: false, message: `Data was refreshed moments ago. Try again in ${Math.ceil(wait / 60_000)} min.` };
  await supabaseAdmin.from("analytics_snapshots").update({ attempted_at: new Date().toISOString() }).eq("source", SOURCE);
  const r = await refreshAnalyticsSnapshot();
  return r.saved ? { ok: true, message: "Data refreshed.", fetchedAt: r.fetchedAt } : { ok: false, message: "Botric returned incomplete data, so the previous data was kept." };
}

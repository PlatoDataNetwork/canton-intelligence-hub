// Brings the bundled project snapshot up to date from this site's own database: the last successful
// directory check, the projects it added, and the GitHub figures the sync jobs store.
// Shared by every site as an identical file; site values live in live-config.ts.
// Hosts without the privileged key, and any failed read, keep the bundled snapshot and its real date.
import { applyDirectory, applyGithub, type LiveOwner } from "./data";
import { HAS_OFFICIAL_DIRECTORY } from "./live-config";

const TTL_MS = 10 * 60_000;
let directoryReadAt = 0;
const ownerReadAt = new Map<string, number>();

async function admin() {
  if (!process.env["SUPABASE_SERVICE_ROLE_KEY"]) return null;
  return (await import("@/integrations/supabase/client.server")).supabaseAdmin;
}

export async function refreshDirectory(): Promise<void> {
  if (!HAS_OFFICIAL_DIRECTORY || Date.now() - directoryReadAt < TTL_MS) return;
  try {
    const db = await admin();
    if (!db) return;
    const [run, added] = await Promise.all([
      db.from("registry_sync_runs").select("started_at").eq("ok", true).order("started_at", { ascending: false }).limit(1).maybeSingle(),
      db.from("registry_additions").select("project").order("first_seen"),
    ]);
    if (run.error || added.error) throw new Error("directory state could not be read");
    applyDirectory(run.data?.started_at ?? null, (added.data ?? []).map((r) => r.project as Record<string, unknown>));
    directoryReadAt = Date.now();
  } catch (e) { console.error("Live project snapshot unavailable", e instanceof Error ? e.message : "Unknown failure"); }
}

/** Loads the stored GitHub figures for these accounts, a few at a time to keep memory small. */
export async function refreshGithub(logins: string[]): Promise<void> {
  const due = [...new Set(logins)].filter((l) => Date.now() - (ownerReadAt.get(l.toLowerCase()) ?? 0) >= TTL_MS);
  if (!due.length) return;
  try {
    const db = await admin();
    if (!db) return;
    for (let i = 0; i < due.length; i += 40) {
      const batch = due.slice(i, i + 40);
      const { data, error } = await db.from("github_owner_snapshots").select("login,payload,fetched_at").in("login", [...new Set(batch.flatMap((l) => [l, l.toLowerCase()]))]);
      if (error) throw new Error("GitHub figures could not be read");
      applyGithub((data ?? []) as unknown as LiveOwner[]);
      for (const l of batch) ownerReadAt.set(l.toLowerCase(), Date.now());
    }
  } catch (e) { console.error("Live GitHub figures unavailable", e instanceof Error ? e.message : "Unknown failure"); }
}

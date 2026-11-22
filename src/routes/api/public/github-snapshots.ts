import { createFileRoute } from "@tanstack/react-router";

type SnapshotRepo = { n?: string; s?: number; f?: number; p?: string };
type SnapshotPayload = { login?: string; stars?: number; forks?: number; followers?: unknown; repos?: SnapshotRepo[]; fetched?: string };

// Slim read-out of the daily-refreshed GitHub snapshots: per-repo stars/forks/last
// push keyed by full name, plus per-account totals. Lets the developers directory
// overlay fresh numbers on the static snapshot without hitting GitHub live.
export const Route = createFileRoute("/api/public/github-snapshots")({
  server: { handlers: { GET: async () => {
    try {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data, error } = await supabaseAdmin.from("github_owner_snapshots").select("login, payload, fetched_at");
      if (error) throw error;
      const repos: Record<string, [number, number, string]> = {};
      const owners: Record<string, { s: number; f: number; at: string }> = {};
      let latest = "";
      for (const row of data ?? []) {
        const payload = row.payload as SnapshotPayload;
        owners[row.login] = { s: payload.stars ?? 0, f: payload.forks ?? 0, at: row.fetched_at };
        if (row.fetched_at > latest) latest = row.fetched_at;
        for (const repo of payload.repos ?? []) {
          if (repo.n) repos[`${row.login}/${repo.n}`.toLowerCase()] = [repo.s ?? 0, repo.f ?? 0, repo.p ?? ""];
        }
      }
      return Response.json({ repos, owners, latest }, { headers: { "cache-control": "public, max-age=900" } });
    } catch { return Response.json({ error: "Snapshots unavailable" }, { status: 502 }); }
  } } },
});

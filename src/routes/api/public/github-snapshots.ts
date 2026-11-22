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
      // Per-repository daily pulls are the most precise source; they override account-level figures.
      const rr = await supabaseAdmin.from("github_repo_snapshots").select("full_name, payload, fetched_at");
      const details: Record<string, { d: string | null; l: string | null; p: string; at: string }> = {};
      for (const row of rr.data ?? []) {
        const pl = row.payload as { stars?: number; forks?: number; pushed?: string; description?: string | null; language?: string | null };
        repos[row.full_name] = [pl.stars ?? 0, pl.forks ?? 0, pl.pushed ?? ""];
        details[row.full_name] = { d: pl.description ?? null, l: pl.language ?? null, p: pl.pushed ?? "", at: row.fetched_at };
        if (row.fetched_at > latest) latest = row.fetched_at;
      }
      return Response.json({ repos, owners, details, latest }, { headers: { "cache-control": "public, max-age=900" } });
    } catch { return Response.json({ error: "Snapshots unavailable" }, { status: 502 }); }
  } } },
});

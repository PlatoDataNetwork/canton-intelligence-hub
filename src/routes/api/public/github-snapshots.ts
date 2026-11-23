import { createFileRoute } from "@tanstack/react-router";

// Slim read-out of the daily-refreshed GitHub snapshots: per-repo stars/forks/last
// push keyed by full name, plus per-account totals. Lets the developers directory
// overlay fresh numbers on the static snapshot without hitting GitHub live.
export const Route = createFileRoute("/api/public/github-snapshots")({
  server: { handlers: { GET: async () => {
    try {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const repos: Record<string, [number, number, string]> = {};
      const owners: Record<string, { s: number; f: number; at: string }> = {};
      let latest = "";
      // All contributor accounts, but only their totals: never send their unrelated repository inventories.
      for (let offset = 0; ; offset += 1000) {
        const { data, error } = await supabaseAdmin.from("github_owner_snapshots").select("login, stars:payload->stars, forks:payload->forks, fetched_at").order("login").range(offset, offset + 999);
        if (error) throw error;
        for (const row of data ?? []) {
          owners[row.login] = { s: Number(row.stars ?? 0), f: Number(row.forks ?? 0), at: row.fetched_at };
          if (row.fetched_at > latest) latest = row.fetched_at;
        }
        if (!data || data.length < 1000) break;
      }
      // Per-repository daily pulls are the most precise source; they override account-level figures.
      const rr = await supabaseAdmin.from("github_repo_snapshots").select("full_name, stars:payload->stars, forks:payload->forks, pushed:payload->>pushed, description:payload->>description, language:payload->>language, fetched_at");
      if (rr.error) throw rr.error;
      const details: Record<string, { d: string | null; l: string | null; p: string; at: string }> = {};
      for (const row of rr.data ?? []) {
        repos[row.full_name] = [Number(row.stars ?? 0), Number(row.forks ?? 0), row.pushed ?? ""];
        details[row.full_name] = { d: row.description ?? null, l: row.language ?? null, p: row.pushed ?? "", at: row.fetched_at };
        if (row.fetched_at > latest) latest = row.fetched_at;
      }
      return Response.json({ repos, owners, details, latest }, { headers: { "cache-control": "public, max-age=900" } });
    } catch { return Response.json({ error: "Snapshots unavailable" }, { status: 502 }); }
  } } },
});

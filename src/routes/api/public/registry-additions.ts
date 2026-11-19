import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
// Public list of companies found by the daily directory check, merged into the Registry by the browser.
export const Route = createFileRoute("/api/public/registry-additions")({
  server: { handlers: { GET: async () => {
    const url = process.env['SUPABASE_URL'] ?? import.meta.env['VITE_SUPABASE_URL'];
    const key = process.env['SUPABASE_PUBLISHABLE_KEY'] ?? import.meta.env['VITE_SUPABASE_PUBLISHABLE_KEY'];
    const sb = createClient(url, key, { auth: { persistSession: false } });
    const { data, error } = await sb.from("registry_additions").select("project").order("first_seen");
    if (error) return Response.json({ projects: [] }, { status: 200, headers: { "cache-control": "public, max-age=60" } });
    return Response.json({ projects: (data ?? []).map((r) => r.project) }, { headers: { "cache-control": "public, max-age=600" } });
  } } },
});

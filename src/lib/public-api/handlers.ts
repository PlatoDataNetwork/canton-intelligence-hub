import { z } from "zod";
import { apiError, CORS, forwardIfExternal, newApiKey, sha256 } from "./core";
import { exportAccess } from "./export-auth";
import { EXPORT_USAGE, formatExport, parseExport } from "./export";
import { EXPORT_DISCLOSURE } from "./export-disclosure";
import { protectedGet } from "./guard";
import { datasetMetadata, findProject, listProjects, PERIODS, projectActivity, projectDetail, projectRepos, projectSources, type Period } from "./data";
import { publicDb } from "@/lib/server/public-db";

export const handleProjects = protectedGet(({ url }) =>
  listProjects({
    category: url.searchParams.get("category")?.slice(0, 80),
    q: url.searchParams.get("q")?.slice(0, 120),
    page: Number(url.searchParams.get("page")) || 1,
    limit: Number(url.searchParams.get("limit")) || 50,
  }),
);

export const handleProjectDetail = protectedGet<{ projectId: string }>(({ params }) => {
  const p = findProject(params.projectId);
  if (!p) return apiError(404, "not_found", `No project with id "${params.projectId}".`);
  return { data: projectDetail(p) };
});

export const handleProjectSources = protectedGet<{ projectId: string }>(({ params }) => {
  const p = findProject(params.projectId);
  if (!p) return apiError(404, "not_found", `No project with id "${params.projectId}".`);
  return { project_id: p.id, data: projectSources(p) };
});

export const handleProjectRepos = protectedGet<{ projectId: string }>(({ params }) => {
  const p = findProject(params.projectId);
  if (!p) return apiError(404, "not_found", `No project with id "${params.projectId}".`);
  return { project_id: p.id, data: projectRepos(p) };
});

export const handleProjectActivity = protectedGet<{ projectId: string }>(({ params, url }) => {
  const p = findProject(params.projectId);
  if (!p) return apiError(404, "not_found", `No project with id "${params.projectId}".`);
  const period = (url.searchParams.get("period") ?? "30d") as Period;
  if (!(period in PERIODS)) return apiError(400, "bad_period", "period must be one of 7d, 30d, 90d, 365d.");
  return { data: projectActivity(p, period) };
});

export const handleChanges = protectedGet(async ({ url }) => {
  const raw = url.searchParams.get("since") ?? new Date(Date.now() - 86400000).toISOString();
  const since = new Date(raw);
  if (Number.isNaN(since.getTime())) return apiError(400, "bad_since", "since must be an ISO-8601 timestamp.");
  const limit = Math.min(200, Math.max(1, Number(url.searchParams.get("limit")) || 100));
  const { data, error } = await publicDb()
    .from("feed_items")
    .select("id,title,source_type,url,host,project_ids,published_at,fetched_at")
    .gt("fetched_at", since.toISOString())
    .order("fetched_at", { ascending: true })
    .limit(limit);
  if (error) return apiError(502, "upstream_error", "Change feed is unavailable right now.");
  const rows = (data ?? []).map((r) => ({ ...r, change_type: "signal" }));
  return { since: since.toISOString(), next_since: rows.at(-1)?.fetched_at ?? null, data: rows };
});

export const handleDatasetsMetadata = protectedGet(() => datasetMetadata());

export function handleExport(schemaVersion: "1.0" | "2.0") {
  return async ({ request, params }: { request: Request; params: { format: string } }) => {
    const format = params.format.replace(/^data\./, "");
    if (format !== "md" && format !== "json" && format !== "rss") return apiError(400, "bad_format", "Choose data.md, data.json or data.rss.");
    let opts;
    try { opts = parseExport(new URL(request.url)); } catch (e) { return apiError(400, "bad_request", e instanceof Error ? e.message : "Invalid selection."); }
    const forwarded = await forwardIfExternal(request);
    if (forwarded) return forwarded;
    const denied = await exportAccess(request);
    if (denied) return denied;
    try {
      const { collectExport } = await import("@/lib/public-api/export.server");
      const datasets = await collectExport(request, opts);
      const records = Object.values(datasets).flatMap((d) => d.records);
      const metadata = { generated_at: new Date().toISOString(), schema_version: schemaVersion, selection: opts, usage: EXPORT_USAGE, datasets: Object.fromEntries(Object.entries(datasets).map(([silo, d]) => [silo, { count: d.records.length, snapshot_at: d.snapshot_at, next_page: d.next_page, unavailable_reason: d.unavailable_reason }])), note: "Snapshots retain observation dates; generation time is not data freshness. since filters recorded publication dates only. No private chats, account data or credentials are exported. Check unavailable_reason for datasets that have no readable snapshot." };
      return new Response(formatExport(format, records, metadata, EXPORT_DISCLOSURE), { headers: { ...CORS, "Content-Type": format === "json" ? "application/feed+json; charset=utf-8" : format === "rss" ? "application/rss+xml; charset=utf-8" : "text/markdown; charset=utf-8", "Content-Disposition": `attachment; filename="canton-signals.${format}"`, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
    } catch (e) {
      console.error("Export unavailable", e instanceof Error ? e.message : "Unknown failure");
      return apiError(502, "dataset_unavailable", "A selected dataset could not be read. Retry or select fewer datasets; no partial file was returned.");
    }
  };
}

const KeyBody = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  label: z.string().trim().max(80).optional(),
  website: z.string().max(0).optional(),
});
const PER_IP_PER_DAY = 3;

export async function handleKeys({ request }: { request: Request }) {
  const fwd = await forwardIfExternal(request);
  if (fwd) return fwd;
  const parsed = KeyBody.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return apiError(400, "bad_request", "Send a valid email address.");
  const { email, label } = parsed.data;
  const ip = request.headers.get("x-client-ip") ?? request.headers.get("cf-connecting-ip") ?? request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const ipHash = await sha256("ip:" + ip);
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  const dayAgo = new Date(Date.now() - 86400000).toISOString();
  const { count: ipCount } = await db.from("api_key_requests").select("id", { count: "exact", head: true }).eq("ip_hash", ipHash).gte("created_at", dayAgo);
  if ((ipCount ?? 0) >= PER_IP_PER_DAY) return apiError(429, "too_many_keys", "Too many keys requested from this network today. Try again tomorrow.");
  const key = newApiKey();
  const { error } = await db.from("api_keys").insert({ email, label: label ?? null, key_hash: await sha256(key), key_prefix: key.slice(0, 10) });
  if (error) return apiError(500, "server_error", "Could not create a key right now.");
  await db.from("api_key_requests").insert({ ip_hash: ipHash, email });
  return Response.json(
    { api_key: key, per_minute: 60, per_day: 5000, note: "Store this key now — it is shown only once and never expires unless revoked." },
    { status: 201, headers: { ...CORS, "Cache-Control": "no-store" } },
  );
}
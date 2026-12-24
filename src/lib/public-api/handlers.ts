import { z } from "zod";
import { apiError, apiJson, CORS, forwardIfExternal, newApiKey, sha256 } from "./core";
import { exportAccess } from "./export-auth";
import { EXPORT_USAGE, formatExport, parseExport, type Silo } from "./export";
import { EXPORT_DISCLOSURE } from "./export-disclosure";
import { guard, protectedGet } from "./guard";
import { cachedAnswer } from "./response-cache";
import { datasetMetadata, findProject, listProjects, PERIODS, projectActivity, projectDetail, projectOwners, projectRepos, projectSources, type Period } from "./data";
import { publicDb } from "@/lib/server/public-db";

/** Keyed project reads use the daily directory check and stored GitHub figures, not only the bundle. */
function projectGet<P>(fn: (a: { request: Request; params: P; url: URL }) => unknown | Response, github = false) {
  return protectedGet<P>(async (a) => {
    const { refreshDirectory, refreshGithub } = await import("./live-snapshot.server");
    await refreshDirectory();
    const p = github ? findProject((a.params as { projectId: string }).projectId) : undefined;
    if (p) await refreshGithub(projectOwners(p));
    return fn(a);
  });
}

export const handleProjects = projectGet(({ url }) =>
  listProjects({
    category: url.searchParams.get("category")?.slice(0, 80),
    q: url.searchParams.get("q")?.slice(0, 120),
    page: Number(url.searchParams.get("page")) || 1,
    limit: Number(url.searchParams.get("limit")) || 50,
  }),
);

export const handleProjectDetail = projectGet<{ projectId: string }>(({ params }) => {
  const p = findProject(params.projectId);
  if (!p) return apiError(404, "not_found", `No project with id "${params.projectId}".`);
  return { data: projectDetail(p) };
});

export const handleProjectSources = projectGet<{ projectId: string }>(({ params }) => {
  const p = findProject(params.projectId);
  if (!p) return apiError(404, "not_found", `No project with id "${params.projectId}".`);
  return { project_id: p.id, data: projectSources(p) };
});

export const handleProjectRepos = projectGet<{ projectId: string }>(({ params }) => {
  const p = findProject(params.projectId);
  if (!p) return apiError(404, "not_found", `No project with id "${params.projectId}".`);
  return { project_id: p.id, data: projectRepos(p) };
}, true);

export const handleProjectActivity = projectGet<{ projectId: string }>(({ params, url }) => {
  const p = findProject(params.projectId);
  if (!p) return apiError(404, "not_found", `No project with id "${params.projectId}".`);
  const period = (url.searchParams.get("period") ?? "30d") as Period;
  if (!(period in PERIODS)) return apiError(400, "bad_period", "period must be one of 7d, 30d, 90d, 365d.");
  return { data: projectActivity(p, period) };
}, true);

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

export const handleDatasetsMetadata = projectGet(({ url }) => datasetMetadata(url.pathname.includes("/v1/") ? "1.0.0" : "2.0.0"));

export function handleExport(schemaVersion: "1.0" | "2.0", fixedSilos?: Silo[]) {
  return async ({ request, params }: { request: Request; params: { format: string } }) => {
    const forwarded = await forwardIfExternal(request);
    if (forwarded) return forwarded;
    const denied = await exportAccess(request);
    if (denied) return denied;
    const format = params.format.replace(/^data\./, "");
    if (format !== "md" && format !== "json" && format !== "rss") return apiError(400, "bad_format", "Choose data.md, data.json or data.rss.");
    let opts;
    try { const url = new URL(request.url); if (fixedSilos) url.searchParams.set("silos", fixedSilos.join(",")); opts = parseExport(url); } catch (e) { return apiError(400, "bad_request", e instanceof Error ? e.message : "Invalid selection."); }
    const selection = opts;
    const build = async (req: Request) => {
      const { collectExport } = await import("@/lib/public-api/export.server");
      const datasets = await collectExport(req, selection);
      const records = Object.values(datasets).flatMap((d) => d.records);
      const metadata = { generated_at: new Date().toISOString(), schema_version: schemaVersion, selection, usage: EXPORT_USAGE, datasets: Object.fromEntries(Object.entries(datasets).map(([silo, d]) => [silo, { count: d.records.length, snapshot_at: d.snapshot_at, next_page: d.next_page, unavailable_reason: d.unavailable_reason }])), note: "Snapshots retain observation dates; generation time is not data freshness. since filters recorded publication dates only. No private chats, account data or credentials are exported. Check unavailable_reason for datasets that have no readable snapshot." };
      const response = new Response(formatExport(format, records, metadata, EXPORT_DISCLOSURE), { headers: { ...CORS, "Content-Type": format === "json" ? "application/feed+json; charset=utf-8" : format === "rss" ? "application/rss+xml; charset=utf-8" : "text/markdown; charset=utf-8", "Content-Disposition": `attachment; filename="canton-signals.${format}"`, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
      return { response, keep: records.length > 0 && Object.values(datasets).every((d) => !d.unavailable_reason) };
    };
    try {
      // The key was checked above, so only the answer itself is shared between callers.
      let first = true;
      return await cachedAnswer(JSON.stringify(["export", schemaVersion, format, selection]), () => {
        const req = first && !request.signal.aborted ? request : new Request(request.url);
        first = false;
        return build(req);
      });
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
// ---- v2 Signals: list/filter/download and single signal ----
const SIGNAL_TYPES = ["web", "muse", "github"] as const;
const SIGNAL_COLS = "id,title,description,url,host,source_type,project_ids,published_at,fetched_at";
const SignalQuery = z.object({
  q: z.string().trim().max(120).optional(),
  type: z.enum(["all", "articles", "briefing", "news", "github"]).optional(),
  source_type: z.string().max(40).optional(),
  project: z.string().trim().regex(/^[a-z0-9._-]{1,80}$/i).optional(),
  host: z.string().trim().regex(/^[a-z0-9.-]{1,120}$/i).optional(),
  since: z.string().datetime({ offset: true }).optional(),
  until: z.string().datetime({ offset: true }).optional(),
  page: z.coerce.number().int().min(1).max(10000).default(1),
  limit: z.coerce.number().int().min(1).max(200).default(50),
  format: z.enum(["json", "csv"]).default("json"),
});

/** Parses signal filters; exported for tests. Defaults to article signals (web + muse), newest first. */
export function parseSignalQuery(url: URL) {
  const raw = Object.fromEntries([...url.searchParams].filter(([, v]) => v !== ""));
  const r = SignalQuery.safeParse(raw);
  if (!r.success) return { error: r.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") };
  const byType: Record<string, string> = { all: "web,muse,github", articles: "web,muse", briefing: "muse", news: "web", github: "github" };
  const types = (r.data.source_type ?? byType[r.data.type ?? "articles"] ?? "web,muse").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
  const bad = types.find((t) => !(SIGNAL_TYPES as readonly string[]).includes(t));
  if (bad) return { error: `source_type must be a comma list of ${SIGNAL_TYPES.join(", ")}.` };
  return { value: { ...r.data, source_types: types } };
}

function csvCell(v: unknown) {
  const s = v == null ? "" : Array.isArray(v) ? v.join("|") : String(v);
  const safe = /^[=+\-@\t\r]/.test(s) ? "'" + s : s; // block spreadsheet formula injection
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}
export function signalsCsv(rows: Record<string, unknown>[]) {
  const cols = ["id", "title", "description", "url", "host", "source_type", "project_ids", "published_at", "fetched_at"];
  return [cols.join(","), ...rows.map((r) => cols.map((c) => csvCell(r[c])).join(","))].join("\r\n") + "\r\n";
}

export async function handleLegacySignals({ request }: { request: Request; params?: unknown }) {
  const fwd = await forwardIfExternal(request);
  if (fwd) return fwd;
  const g = await guard(request);
  if (!g.ok) return g.res;
  const parsed = parseSignalQuery(new URL(request.url));
  if ("error" in parsed) return apiError(400, "bad_request", parsed.error ?? "Invalid filters.");
  const o = parsed.value;
  let query = publicDb().from("feed_items").select(SIGNAL_COLS, { count: "exact" }).in("source_type", o.source_types)
    .order("published_at", { ascending: false, nullsFirst: false }).order("id");
  if (o.q) query = query.ilike("title", `%${o.q.replace(/[%_\\]/g, "")}%`);
  if (o.project) query = query.contains("project_ids", [o.project]);
  if (o.host) query = query.eq("host", o.host.toLowerCase());
  if (o.since) query = query.gte("published_at", o.since);
  if (o.until) query = query.lte("published_at", o.until);
  const start = (o.page - 1) * o.limit;
  const { data, error, count } = await query.range(start, start + o.limit - 1);
  if (error) return apiError(502, "upstream_error", "Signal archive is unavailable right now.");
  const rows = (data ?? []) as Record<string, unknown>[];
  if (o.format === "csv") {
    return new Response(signalsCsv(rows), { headers: { ...CORS, ...g.headers, "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="canton-signals-p${o.page}.csv"`, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
  }
  const total = count ?? null;
  const filters = { type: o.type ?? (o.source_type ? null : "articles"), q: o.q ?? null, source_type: o.source_types, project: o.project ?? null, host: o.host ?? null, since: o.since ?? null, until: o.until ?? null };
  return apiJson(request, { filters, page: o.page, limit: o.limit, total, next_page: total != null && start + rows.length < total ? o.page + 1 : null, data: rows }, g.headers);
}

export const handleSignalDetail = protectedGet<{ signalId: string }>(async ({ params }) => {
  const id = params.signalId.slice(0, 200);
  const db = publicDb();
  const { data, error } = await db.from("feed_items").select(SIGNAL_COLS).eq("id", id).maybeSingle();
  if (error) return apiError(502, "upstream_error", "Signal archive is unavailable right now.");
  if (!data) return apiError(404, "not_found", `No signal with id "${id}".`);
  const { data: article } = await db.rpc("get_feed_article", { _url: data.url });
  return { data: { ...data, article: article ?? null } };
});

export const handleSignalDownload = handleExport("2.0", ["signals"]);
/** Explicit legacy filters retain their existing standard-quota response contract. */
export function handleSignals({ request }: { request: Request; params?: unknown }) {
  const url = new URL(request.url);
  if (["type", "source_type", "project", "host", "until", "format"].some(name => url.searchParams.has(name))) return handleLegacySignals({ request });
  return handleSignalDownload({ request, params: { format: "json" } });
}

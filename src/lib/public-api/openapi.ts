// One browser-safe API contract supplies REST specs and both documentation surfaces.
import { API_V2_VERSION, API_VERSION } from "./versions";
import { API_ERRORS } from "./errors";
import { SILOS } from "./export";

type Schema = Record<string, unknown>;
export type ApiParameter = { name: string; in: "path" | "query"; required?: boolean; description?: string; schema: Schema; example?: string };
export type ApiOperation = { summary: string; description?: string; parameters?: ApiParameter[]; security?: Record<string, string[]>[]; requestBody?: Schema; responses: Record<string, Schema>; operationId?: string };
type Paths = Record<string, { get?: ApiOperation; post?: ApiOperation }>;
const text = { type: "string" };
const integer = { type: "integer" };
const nullableText = { type: ["string", "null"] };
const timestamp = { type: ["string", "null"], format: "date-time" };
const ref = (name: string) => ({ $ref: `#/components/schemas/${name}` });
const array = (items: Schema) => ({ type: "array", items });
const object = (properties: Record<string, Schema>, required = Object.keys(properties)) => ({ type: "object", properties, required });
const page = (row: string) => object({ data: array(ref(row)), page: integer, limit: integer, total: { type: ["integer", "null"] } });
const freshness = { snapshot_at: timestamp, snapshot_age_seconds: { type: ["integer", "null"] }, snapshot_stale: { type: "boolean" }, snapshot_stale_after_seconds: integer, profiles_built_at: timestamp };
export const API_SCHEMAS: Record<string, Schema> = {
  ErrorEnvelope: object({ error: object({ code: { type: "string", enum: Object.keys(API_ERRORS) }, message: text }) }),
  ProjectSummary: object({ project_id: text, name: text, tagline: nullableText, categories: array(text), roles: array(text), website: nullableText, github_accounts: integer }),
  Project: { allOf: [ref("ProjectSummary"), object({ description: nullableText, links: array(object({ type: text, url: text })), snapshot_at: timestamp, verification_status: text })] },
  ProjectResponse: object({ data: ref("Project") }),
  ProjectPage: page("ProjectSummary"),
  Source: object({ type: text, url: text, evidence: { type: "string", enum: ["verified-source", "source-reported", "inferred", "unverified"] } }),
  SourcesResponse: object({ project_id: text, data: array(ref("Source")) }),
  Repository: object({ full_name: text, stars: integer, description: nullableText, url: text }),
  GithubAccount: object({ owner: text, url: text, repos: { type: ["integer", "null"] }, stars: { type: ["integer", "null"] }, forks: { type: ["integer", "null"] }, languages: array(text), last_push: nullableText, observed_at: nullableText, top_repositories: array(ref("Repository")) }),
  ReposResponse: object({ project_id: text, data: array(ref("GithubAccount")) }),
  Activity: object({ project_id: text, period: { type: "string", enum: ["7d", "30d", "90d", "365d"] }, since: timestamp, github_accounts: integer, accounts_pushed_in_period: integer, last_push: nullableText, note: text }),
  ActivityResponse: object({ data: ref("Activity") }),
  Signal: object({ id: text, title: text, description: nullableText, url: text, host: nullableText, source_type: text, project_ids: array(text), published_at: timestamp, fetched_at: timestamp, meta: { type: ["object", "null"], additionalProperties: true }, updated_at: timestamp }, ["id", "title", "url", "source_type", "project_ids", "published_at", "fetched_at"]),
  Article: object({ markdown: text, sourceUrl: text, title: text }, ["markdown"]),
  SignalResponse: object({ data: { allOf: [ref("Signal"), object({ article: { anyOf: [ref("Article"), { type: "null" }] } })] } }),
  SignalPage: { allOf: [page("Signal"), object({ next_page: { type: ["integer", "null"] }, filters: { type: "object", additionalProperties: true } })] },
  Change: { allOf: [ref("Signal"), object({ change_type: { const: "signal", type: "string" } })] },
  ChangePage: object({ since: timestamp, next_since: timestamp, data: array(ref("Change")) }),
  Metadata: object({ api_version: text, ...freshness, records: object({ projects: integer, projects_with_github: integer }), categories: { type: "object", additionalProperties: integer }, license: text, evidence_statuses: array(text), refresh: text }),
  Health: object({ ok: { type: "boolean" }, api_version: text, ...freshness, time: { type: "string", format: "date-time" } }),
  KeyIssued: object({ api_key: text, per_minute: integer, per_day: integer, note: text }),
  FeedCursor: object({ since: text, after: text }),
  FeedSyncPage: object({ data: array(ref("Signal")), has_more: { type: "boolean" }, next_cursor: { anyOf: [ref("FeedCursor"), { type: "null" }] } }),
  ArticleRow: object({ url: text, article: ref("Article"), updated_at: timestamp }, ["url", "article", "updated_at"]),
  ArticleSyncPage: object({ data: array(ref("ArticleRow")), has_more: { type: "boolean" }, next_cursor: { anyOf: [ref("FeedCursor"), { type: "null" }] } }),
  RegistrySnapshot: object({ projects: array({ type: "object", properties: { id: text, name: text }, additionalProperties: true }), generated: nullableText }, ["projects"]),
  SignalsContext: object({ data: object({ registry: ref("RegistrySnapshot"), githubProjects: array(text) }) }),
  ExportRecord: object({ id: text, silo: { type: "string", enum: SILOS.map(([id]) => id) }, title: text, url: text, content_markdown: text, published_at: timestamp, source_urls: array(text), snapshot_at: timestamp, data: { type: "object", additionalProperties: true } }),
  ExportDataset: object({ count: integer, snapshot_at: timestamp, next_page: { type: ["integer", "null"] }, unavailable_reason: nullableText }),
  ExportMetadata: object({ generated_at: timestamp, schema_version: text, selection: { type: "object", additionalProperties: true }, datasets: { type: "object", additionalProperties: ref("ExportDataset") }, attribution: text, disclosure: text, usage: { type: "object", additionalProperties: true }, note: text }),
  JsonFeedItem: object({ id: text, url: text, title: text, content_text: text, date_published: timestamp, authors: array(object({ name: text })), tags: array(text), _canton: ref("ExportRecord") }, ["id", "url", "title", "content_text", "authors", "tags", "_canton"]),
  JsonFeed: object({ version: text, title: text, home_page_url: text, description: text, language: text, items: array(ref("JsonFeedItem")), _canton: ref("ExportMetadata") }),
  RssDocument: { type: "string", description: "RSS 2.0 XML with canton:data, canton:metadata and canton:disclosure extensions." },
  MarkdownDocument: { type: "string", description: "UTF-8 Markdown containing full available text, structured records, provenance and disclosure." },
  CsvDocument: { type: "string", description: "CSV source rows with spreadsheet formula protection." },
};
const json = (schema: string) => ({ "application/json": { schema: ref(schema) } });
const errorResponse = { description: "Typed API error; code is from ErrorEnvelope", content: json("ErrorEnvelope") };
const responses = (schema: string, status = "200"): Record<string, Schema> => ({ [status]: { description: schema, content: json(schema) }, "400": errorResponse, "401": errorResponse, "404": errorResponse, "405": { ...errorResponse, headers: { Allow: { schema: text } } }, "429": { ...errorResponse, headers: { "Retry-After": { schema: integer } } }, "500": errorResponse, "502": errorResponse, "503": errorResponse });
const exportsResponse = () => ({ ...responses("JsonFeed"), "200": { description: "Export attachment; format chooses the content type", content: { "application/feed+json": { schema: ref("JsonFeed") }, "application/rss+xml": { schema: ref("RssDocument") }, "text/markdown": { schema: ref("MarkdownDocument") } } } });
const query = (name: string, schema: Schema, description?: string): ApiParameter => ({ name, in: "query", schema, ...(description ? { description } : {}) });
const id: ApiParameter = { name: "projectId", in: "path", required: true, schema: text, example: "digital-asset" };
const format: ApiParameter = { name: "format", in: "path", required: true, schema: { type: "string", enum: ["json", "rss", "md"], default: "json" } };
const signalParameters = [query("q", { type: "string", maxLength: 200 }, "Case-insensitive title search"), query("since", { type: "string", format: "date-time" }, "Inclusive publication timestamp"), query("page", { type: "integer", minimum: 1, maximum: 100000, default: 1 }), query("limit", { type: "integer", minimum: 1, maximum: 100, default: 25 })];
const exportParameters = [format, query("silos", { type: "string", default: "signals", description: SILOS.map(([id]) => id).join(", ") }), ...signalParameters];
const exportDescription = "Valid non-revoked key required; exports do not consume standard-request quotas. JSON Feed, RSS 2.0 or Markdown with observation dates, original-source attribution, full available article text and explicit archived_summary_only labels. Follow _canton.datasets.<dataset>.next_page.";
function corePaths(prefix: "/v1" | "/v2"): Paths {
  return {
    [`${prefix}/projects`]: { get: { summary: "List projects", description: "Paginated Project Registry companies, filtered by category or name; alphabetical ordering.", parameters: [query("category", { type: "string" }), query("q", { type: "string", maxLength: 120 }), query("page", { type: "integer", minimum: 1, default: 1 }), query("limit", { type: "integer", maximum: 100, default: 50 })], responses: responses("ProjectPage") } },
    [`${prefix}/projects/{projectId}`]: { get: { summary: "Project profile", description: "Full company profile, roles, links, snapshot time and source-reported evidence status.", parameters: [id], responses: responses("ProjectResponse") } },
    [`${prefix}/projects/{projectId}/sources`]: { get: { summary: "Project sources", description: "Normalized URL evidence, deduplicated with verified-source precedence.", parameters: [id], responses: responses("SourcesResponse") } },
    [`${prefix}/projects/{projectId}/repos`]: { get: { summary: "Project repositories", description: "Whole public GitHub organisation footprints and tracked top repositories; not Canton-specific activity totals.", parameters: [id], responses: responses("ReposResponse") } },
    [`${prefix}/projects/{projectId}/activity`]: { get: { summary: "Project activity", description: "Visible GitHub organisation pushes; an indicator, not proof of Canton deployment.", parameters: [id, query("period", { type: "string", enum: ["7d", "30d", "90d", "365d"], default: "30d" })], responses: responses("ActivityResponse") } },
    [`${prefix}/changes`]: { get: { summary: "Recent changes", description: "Newly ingested Signal Feed rows, fetched_at ascending; poll next_since.", parameters: [query("since", { type: "string", format: "date-time" }), query("limit", { type: "integer", maximum: 200, default: 100 })], responses: responses("ChangePage") } },
    [`${prefix}/health`]: { get: { summary: "Service health", description: "Live server time and dated snapshot age. Stale after 24 hours. No key required; quota headers do not apply.", security: [], responses: responses("Health") } },
    [`${prefix}/datasets/metadata`]: { get: { summary: "Dataset metadata", description: "Record counts, categories, observation age, attribution and evidence statuses. A key is required.", responses: responses("Metadata") } },
    [`${prefix}/keys`]: { post: { summary: "Request API key", description: "Issue a free key, shown once; never automatically sends a data request. Existing per-network issuance restrictions remain.", security: [], requestBody: { required: true, content: { "application/json": { schema: object({ email: { type: "string", format: "email", maxLength: 254 }, label: { type: "string", maxLength: 80 } }, ["email"]) } } }, responses: responses("KeyIssued", "201") } },
    [`${prefix}/export/data.{format}`]: { get: { summary: "Data exports (JSON / RSS / Markdown)", description: exportDescription, parameters: exportParameters, responses: exportsResponse() } },
  };
}
const signalDescription = "Non-GitHub Signal articles newest first, full available text and explicit summary-only labels. " + exportDescription;
const cursorParameters = [query("since", { type: "string", format: "date-time", default: "1970-01-01T00:00:00Z" }), query("after", text), query("limit", { type: "integer", minimum: 1, maximum: 1000, default: 500 })];
const BASE = {
  openapi: "3.1.0",
  servers: [{ url: "https://canton.w3ai.io/api/public" }],
  security: [{ ApiKey: [] }, { BearerKey: [] }],
  components: { securitySchemes: { ApiKey: { type: "apiKey", in: "header", name: "x-api-key" }, BearerKey: { type: "http", scheme: "bearer", bearerFormat: "csk_ API key" } }, schemas: API_SCHEMAS },
};
export const OPENAPI = { ...BASE, info: { title: "Canton Open Intelligence API", version: API_VERSION, description: "Read-only, provenance-aware Canton ecosystem snapshots and live changes. All REST data reads require a key; health and key issuance do not. MCP separately exposes intentionally public snapshots without registration. Anonymous IP throttling is not currently implemented.", contact: { email: "Infiniiti@w3ai.io" } }, paths: corePaths("/v1") };
export const OPENAPI_V2 = { ...BASE, info: { ...OPENAPI.info, version: API_V2_VERSION }, paths: {
  ...corePaths("/v2"),
  "/v2/signals": { get: { summary: "Latest Signals", description: signalDescription + " Explicit type/source_type/project/host/until/format filters select the legacy standard-quota list/CSV contract (limit <=200, q <=120).", parameters: [...signalParameters, query("type", { type: "string", enum: ["all", "articles", "briefing", "news", "github"] }), query("source_type", text), query("project", text), query("host", text), query("until", { type: "string", format: "date-time" }), query("format", { type: "string", enum: ["json", "csv"] })], responses: { ...responses("JsonFeed"), "200": { description: "JSON Feed by default; explicit legacy filters select list JSON or CSV", content: { "application/feed+json": { schema: ref("JsonFeed") }, "application/json": { schema: ref("SignalPage") }, "text/csv": { schema: ref("CsvDocument") } } } } } },
  "/v2/signals/download/data.{format}": { get: { summary: "Download Signals", description: signalDescription, parameters: [format, ...signalParameters], responses: exportsResponse() } },
  "/v2/signals/sync": { get: { summary: "Sync Signals", description: "Complete feed_items mirror ordered by modification time and id, including GitHub; resumes from next_cursor.", parameters: cursorParameters, responses: responses("FeedSyncPage") } },
  "/v2/signals/articles/sync": { get: { summary: "Sync Signal articles", description: "Completed public rewritten articles in stable modification order; no private ingestion state.", parameters: cursorParameters, responses: responses("ArticleSyncPage") } },
  "/v2/signals/context": { get: { summary: "Signals context", description: "Registry snapshot and GitHub coverage used by the native Signals feed.", responses: responses("SignalsContext") } },
  "/v2/signals/{signalId}": { get: { summary: "Signal detail", description: "One archived signal with stored article when available.", parameters: [{ name: "signalId", in: "path", required: true, schema: text }], responses: responses("SignalResponse") } },
} satisfies Paths };
export function apiOperations(version: "v1" | "v2") {
  const paths: Paths = version === "v1" ? OPENAPI.paths : OPENAPI_V2.paths;
  return Object.entries(paths).flatMap(([path, methods]) => Object.entries(methods).map(([method, operation]) => ({ path, method: method.toUpperCase(), ...operation })));
}

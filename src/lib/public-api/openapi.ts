// OpenAPI 3.1 descriptions of the public v1 and v2 APIs.
import { API_V2_VERSION, API_VERSION } from "./data";

const id = { name: "projectId", in: "path", required: true, schema: { type: "string" }, example: "digital-asset" };
const ok = (d: string) => ({ "200": { description: d }, "401": { description: "Missing or invalid key" }, "404": { description: "Not found" }, "429": { description: "Rate limited" } });

function corePaths(prefix: "/v1" | "/v2") {
  return {
    [`${prefix}/projects`]: { get: { summary: "List projects", parameters: [
      { name: "category", in: "query", schema: { type: "string" } }, { name: "q", in: "query", schema: { type: "string" } },
      { name: "page", in: "query", schema: { type: "integer", minimum: 1 } }, { name: "limit", in: "query", schema: { type: "integer", maximum: 100 } }], responses: ok("Paginated projects") } },
    [`${prefix}/projects/{projectId}`]: { get: { summary: "Project record", parameters: [id], responses: ok("Project") } },
    [`${prefix}/projects/{projectId}/sources`]: { get: { summary: "Evidence sources for a project", parameters: [id], responses: ok("Sources") } },
    [`${prefix}/projects/{projectId}/repos`]: { get: { summary: "Public GitHub accounts and top repositories", parameters: [id], responses: ok("Repos") } },
    [`${prefix}/projects/{projectId}/activity`]: { get: { summary: "Visible development activity", parameters: [id, { name: "period", in: "query", schema: { enum: ["7d", "30d", "90d", "365d"] } }], responses: ok("Activity") } },
    [`${prefix}/changes`]: { get: { summary: "Signals ingested since a time", parameters: [{ name: "since", in: "query", schema: { type: "string", format: "date-time" } }, { name: "limit", in: "query", schema: { type: "integer", maximum: 200 } }], responses: ok("Changes") } },
    [`${prefix}/health`]: { get: { summary: "Service health (no key)", security: [], responses: { "200": { description: "OK" } } } },
    [`${prefix}/datasets/metadata`]: { get: { summary: "Dataset counts, license and snapshot time", responses: ok("Metadata") } },
    [`${prefix}/keys`]: { post: { summary: "Request a free API key (no key)", security: [], requestBody: { content: { "application/json": { schema: { type: "object", required: ["email"], properties: { email: { type: "string", format: "email" }, label: { type: "string" } } } } } }, responses: { "201": { description: "Key issued once" }, "429": { description: "Too many requests" } } } },
  };
}

const BASE = {
  openapi: "3.1.0",
  servers: [{ url: "https://canton.w3ai.io/api/public" }],
  security: [{ ApiKey: [] }],
  components: { securitySchemes: { ApiKey: { type: "apiKey", in: "header", name: "x-api-key" } } },
};

const signalParameters = [
  { name: "q", in: "query", description: "Case-insensitive title search", schema: { type: "string", maxLength: 200 } },
  { name: "since", in: "query", description: "Inclusive publication timestamp", schema: { type: "string", format: "date-time" } },
  { name: "page", in: "query", schema: { type: "integer", minimum: 1, maximum: 100000, default: 1 } },
  { name: "limit", in: "query", schema: { type: "integer", minimum: 1, maximum: 100, default: 25 } },
];
const signalDescription = "API-key-protected, unlimited export requests for now. Non-GitHub Signal articles ordered newest first, with provenance and disclosures. Follow _canton.datasets.signals.next_page for subsequent pages. Archived summary-only records are labelled; no fabricated article bodies.";

export const OPENAPI = {
  ...BASE,
  info: { title: "Canton Open Intelligence API", version: API_VERSION, description: "Read-only, provenance-aware ecosystem data for Canton projects. Published by Infiniti Markets LLC (Canton Signals).", contact: { email: "Infiniiti@w3ai.io" } },
  paths: corePaths("/v1"),
};

export const OPENAPI_V2 = {
  ...BASE,
  info: { title: "Canton Open Intelligence API", version: API_V2_VERSION, description: "Read-only, provenance-aware ecosystem data and on-the-fly Markdown, JSON Feed, and RSS dataset exports for Canton projects. Published by Infiniti Markets LLC (Canton Signals).", contact: { email: "Infiniiti@w3ai.io" } },
  paths: {
    ...corePaths("/v2"),
    "/v2/signals": { get: {
      summary: "Download latest or filtered Signals as JSON Feed", description: signalDescription,
      parameters: signalParameters,
      responses: { "200": { description: "JSON Feed attachment", content: { "application/feed+json": { schema: { type: "object" } } } }, "400": { description: "Invalid filters" }, "401": { description: "Missing, invalid or revoked key" }, "502": { description: "Signal data unavailable" } },
    } },
    "/v2/signals/download/data.{format}": { get: {
      summary: "Download Signals as JSON Feed, RSS or Markdown", description: signalDescription,
      parameters: [{ name: "format", in: "path", required: true, schema: { enum: ["json", "rss", "md"] } }, ...signalParameters],
      responses: { "200": { description: "Signal file attachment", content: { "application/feed+json": {}, "application/rss+xml": {}, "text/markdown": {} } }, "400": { description: "Invalid format or filters" }, "401": { description: "Missing, invalid or revoked key" }, "502": { description: "Signal data unavailable" } },
    } },
    "/v2/signals/sync": { get: { summary: "Complete feed_items mirror batch in stable modification order", parameters: [
      { name: "since", in: "query", schema: { type: "string", format: "date-time" } }, { name: "after", in: "query", schema: { type: "string" } },
      { name: "limit", in: "query", schema: { type: "integer", minimum: 1, maximum: 1000, default: 500 } }], responses: ok("Feed rows and next cursor") } },
    "/v2/signals/articles/sync": { get: { summary: "Completed rewritten feed_articles mirror batch", parameters: [
      { name: "since", in: "query", schema: { type: "string", format: "date-time" } }, { name: "after", in: "query", description: "Last source URL from the previous cursor", schema: { type: "string" } },
      { name: "limit", in: "query", schema: { type: "integer", minimum: 1, maximum: 1000, default: 500 } }], responses: ok("Completed rewrites and next cursor") } },
    "/v2/signals/context": { get: { summary: "Registry project lookup and GitHub-project coverage used by Signals", responses: ok("Signals context") } },
    "/v2/signals/{signalId}": { get: { summary: "One signal with its published article when available", parameters: [{ name: "signalId", in: "path", required: true, schema: { type: "string" } }], responses: ok("Signal") } },
    "/v2/export/data.{format}": {
      get: {
        summary: "Export selected public datasets as Markdown, JSON Feed, or RSS",
        parameters: [
          { name: "format", in: "path", required: true, schema: { enum: ["json", "rss", "md"] }, example: "json" },
          { name: "silos", in: "query", schema: { type: "string" }, example: "signals,registry" },
          { name: "q", in: "query", schema: { type: "string" } },
          { name: "since", in: "query", schema: { type: "string", format: "date-time" } },
          { name: "page", in: "query", schema: { type: "integer", minimum: 1 } },
          { name: "limit", in: "query", schema: { type: "integer", minimum: 1, maximum: 100 } },
        ],
        responses: ok("Export file in JSON Feed, RSS 2.0, or Markdown format"),
      },
    },
  },
};

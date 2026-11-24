// OpenAPI 3.1 description of the public v1 API (served at /api/public/v1/openapi.json).
import { API_VERSION } from "./data";

const id = { name: "projectId", in: "path", required: true, schema: { type: "string" }, example: "digital-asset" };
const ok = (d: string) => ({ "200": { description: d }, "401": { description: "Missing or invalid key" }, "404": { description: "Not found" }, "429": { description: "Rate limited" } });

export const OPENAPI = {
  openapi: "3.1.0",
  info: { title: "Canton Open Intelligence API", version: API_VERSION, description: "Read-only, provenance-aware ecosystem data for Canton projects. Published by Infiniti Markets LLC (Canton Signals).", contact: { email: "Infiniiti@w3ai.io" } },
  servers: [{ url: "https://canton.w3ai.io/api/public" }],
  security: [{ ApiKey: [] }],
  components: { securitySchemes: { ApiKey: { type: "apiKey", in: "header", name: "x-api-key" } } },
  paths: {
    "/v1/projects": { get: { summary: "List projects", parameters: [
      { name: "category", in: "query", schema: { type: "string" } }, { name: "q", in: "query", schema: { type: "string" } },
      { name: "page", in: "query", schema: { type: "integer", minimum: 1 } }, { name: "limit", in: "query", schema: { type: "integer", maximum: 100 } }], responses: ok("Paginated projects") } },
    "/v1/projects/{projectId}": { get: { summary: "Project record", parameters: [id], responses: ok("Project") } },
    "/v1/projects/{projectId}/sources": { get: { summary: "Evidence sources for a project", parameters: [id], responses: ok("Sources") } },
    "/v1/projects/{projectId}/repos": { get: { summary: "Public GitHub accounts and top repositories", parameters: [id], responses: ok("Repos") } },
    "/v1/projects/{projectId}/activity": { get: { summary: "Visible development activity", parameters: [id, { name: "period", in: "query", schema: { enum: ["7d", "30d", "90d", "365d"] } }], responses: ok("Activity") } },
    "/v1/changes": { get: { summary: "Signals ingested since a time", parameters: [{ name: "since", in: "query", schema: { type: "string", format: "date-time" } }, { name: "limit", in: "query", schema: { type: "integer", maximum: 200 } }], responses: ok("Changes") } },
    "/v1/health": { get: { summary: "Service health (no key)", security: [], responses: { "200": { description: "OK" } } } },
    "/v1/datasets/metadata": { get: { summary: "Dataset counts, license and snapshot time", responses: ok("Metadata") } },
    "/v1/keys": { post: { summary: "Request a free API key (no key)", security: [], requestBody: { content: { "application/json": { schema: { type: "object", required: ["email"], properties: { email: { type: "string", format: "email" }, label: { type: "string" } } } } } }, responses: { "201": { description: "Key issued once" }, "429": { description: "Too many requests" } } } },
  },
};

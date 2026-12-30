import { OPENAPI_V2, type ApiOperation, type ApiParameter } from "@/lib/public-api/openapi";

/** Everything on the Agent SDK page is generated here from the API's own OpenAPI description. */
export const SITE = "https://canton.w3ai.io";
export const BASE = OPENAPI_V2.servers[0]!.url;
export const MCP_URL = `${SITE}/mcp`;

type Method = { ts: string; py: string; path: string; about: string; text?: true; query?: string[]; tool?: false };
/** `query` narrows the parameters where the endpoint has a second, older contract. `text` marks an answer that isn't always JSON. */
export const METHODS: Method[] = [
  { ts: "health", py: "health", path: "/v2/health", about: "Service status and data age. Works without a key." },
  { ts: "projects", py: "projects", path: "/v2/projects", about: "Search the Project Registry." },
  { ts: "project", py: "project", path: "/v2/projects/{projectId}", about: "One company profile." },
  { ts: "projectSources", py: "project_sources", path: "/v2/projects/{projectId}/sources", about: "Where a profile's facts come from." },
  { ts: "projectRepos", py: "project_repos", path: "/v2/projects/{projectId}/repos", about: "A company's public GitHub accounts and top repositories." },
  { ts: "projectActivity", py: "project_activity", path: "/v2/projects/{projectId}/activity", about: "Recent GitHub pushes for a company." },
  { ts: "signals", py: "signals", path: "/v2/signals", about: "Newest Signals with full article text, as a JSON Feed (read .items).", query: ["q", "since", "page", "limit"] },
  { ts: "signal", py: "signal", path: "/v2/signals/{signalId}", about: "One signal with its article." },
  { ts: "changes", py: "changes", path: "/v2/changes", about: "Everything added since a time, oldest first." },
  { ts: "syncSignals", py: "sync_signals", path: "/v2/signals/sync", about: "Mirror every signal with a cursor.", tool: false },
  { ts: "syncArticles", py: "sync_articles", path: "/v2/signals/articles/sync", about: "Mirror finished articles with a cursor.", tool: false },
  { ts: "datasets", py: "datasets", path: "/v2/datasets/metadata", about: "Record counts, categories and data dates." },
  { ts: "exportData", py: "export_data", path: "/v2/export/data.{format}", about: "Download datasets as JSON, RSS or Markdown text.", text: true, tool: false },
];

const paths = OPENAPI_V2.paths as Record<string, { get?: ApiOperation }>;
export function operationOf(m: Method): ApiOperation {
  const op = paths[m.path]?.get;
  if (!op) throw new Error(`${m.path} is not in the OpenAPI description`);
  return op;
}
const params = (m: Method, where: "path" | "query"): ApiParameter[] => (operationOf(m).parameters ?? []).filter((p) => p.in === where && (where === "path" || !m.query || m.query.includes(p.name)));
const snake = (s: string) => s.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);

const tsType = (p: ApiParameter): string => Array.isArray(p.schema["enum"]) ? (p.schema["enum"] as string[]).map((v) => `"${v}"`).join(" | ") : p.schema["type"] === "integer" ? "number" : "string";
export function typescriptClient(): string {
  const body = METHODS.map((m) => {
    const path = params(m, "path"), query = params(m, "query");
    const args = [...path.map((p) => `${p.name}: ${tsType(p)}`), ...(query.length ? [`query: { ${query.map((p) => `${p.name}?: ${tsType(p)}`).join("; ")} } = {}`] : [])];
    const url = path.length ? `\`${m.path.replace(/\{(\w+)\}/g, "${encodeURIComponent($1)}")}\`` : `"${m.path}"`;
    const call = m.text ? `return (await this.request(${url}${query.length ? ", query" : ""})).text();` : `return (await this.request(${url}${query.length ? ", query" : ""})).json() as Promise<T>;`;
    return `  /** ${m.about} GET ${m.path} */\n  async ${m.ts}${m.text ? "" : "<T = any>"}(${args.join(", ")}): Promise<${m.text ? "string" : "T"}> {\n    ${call}\n  }`;
  }).join("\n\n");
  return `// Canton Signals API v2 client. Node.js 18 or newer, nothing to install.
// Keep the key on your server: never ship it in browser code.
export class CantonSignalsError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "CantonSignalsError";
    this.status = status;
    this.code = code;
  }
}

type Query = Record<string, string | number | undefined>;

export class CantonSignals {
  #key: string;
  #base: string;
  constructor(apiKey: string, base = "${BASE}") {
    this.#key = apiKey;
    this.#base = base;
  }

  /** Waits and retries twice when the API answers 429. */
  private async request(path: string, query: Query = {}, retries = 2): Promise<Response> {
    const url = new URL(this.#base + path);
    for (const [name, value] of Object.entries(query)) if (value !== undefined) url.searchParams.set(name, String(value));
    const res = await fetch(url, { headers: { "x-api-key": this.#key } });
    if (res.status === 429 && retries > 0) {
      const wait = Number(res.headers.get("retry-after") ?? 60);
      if (wait <= 60) {
        await new Promise((done) => setTimeout(done, wait * 1000));
        return this.request(path, query, retries - 1);
      }
    }
    if (res.ok) return res;
    const { error } = await res.json().catch(() => ({ error: null }));
    throw new CantonSignalsError(res.status, error?.code ?? "unknown", error?.message ?? res.statusText);
  }

${body}
}

// const canton = new CantonSignals(process.env.CANTON_API_KEY!);
// const { data, total } = await canton.projects({ q: "wallet", limit: 25 });
`;
}

export function pythonClient(): string {
  const body = METHODS.map((m) => {
    const path = params(m, "path"), query = params(m, "query");
    const args = ["self", ...path.map((p) => `${snake(p.name)}: str`), ...(query.length ? ["*", ...query.map((p) => `${snake(p.name)}: ${p.schema["type"] === "integer" ? "int" : "str"} | None = None`)] : [])];
    const url = path.length ? `f"${m.path.replace(/\{(\w+)\}/g, (_, n: string) => `{quote(${snake(n)}, safe='')}`)}"` : `"${m.path}"`;
    const q = query.length ? `, {${query.map((p) => `"${p.name}": ${snake(p.name)}`).join(", ")}}` : "";
    return `    def ${m.py}(${args.join(", ")})${m.text ? " -> str" : " -> dict"}:\n        """${m.about} GET ${m.path}"""\n        return self._request(${url}${q}).${m.text ? "text" : "json()"}`;
  }).join("\n\n");
  return `# Canton Signals API v2 client. Python 3.10 or newer: pip install requests
# Keep the key on your server: never commit it or put it in client-side code.
from __future__ import annotations

import time
from urllib.parse import quote

import requests


class CantonSignalsError(Exception):
    def __init__(self, status: int, code: str, message: str):
        super().__init__(f"{status} {code}: {message}")
        self.status = status
        self.code = code


class CantonSignals:
    def __init__(self, api_key: str, base: str = "${BASE}"):
        self.base = base
        self.session = requests.Session()
        self.session.headers["x-api-key"] = api_key

    def _request(self, path: str, params: dict | None = None, retries: int = 2) -> requests.Response:
        """Waits and retries twice when the API answers 429."""
        res = self.session.get(self.base + path, params=params, timeout=60)
        if res.status_code == 429 and retries > 0:
            wait = int(res.headers.get("retry-after", 60))
            if wait <= 60:
                time.sleep(wait)
                return self._request(path, params, retries - 1)
        if res.ok:
            return res
        try:
            error = res.json()["error"]
        except (ValueError, KeyError, TypeError):
            error = {}
        raise CantonSignalsError(res.status_code, error.get("code", "unknown"), error.get("message", res.reason))

${body}


# import os
# canton = CantonSignals(os.environ["CANTON_API_KEY"])
# page = canton.projects(q="wallet", limit=25)
`;
}

export type Tool = { name: string; description: string; schema: { type: "object"; properties: Record<string, Record<string, unknown>>; required: string[]; additionalProperties: false } };
export const TOOL_METHODS = METHODS.filter((m) => m.tool !== false);
/** One callable tool per read, named after the client's method. */
export const tools = (): Tool[] => TOOL_METHODS.map((m) => {
  const list = [...params(m, "path"), ...params(m, "query")];
  return {
    name: `canton_${m.py}`, description: `${m.about} ${operationOf(m).description ?? ""}`.trim().slice(0, 600),
    schema: {
      type: "object", required: list.filter((p) => p.in === "path").map((p) => p.name), additionalProperties: false,
      properties: Object.fromEntries(list.map((p) => [p.name, { ...p.schema, ...(p.description ? { description: p.description } : p.name === "projectId" ? { description: "Registry id, for example digital-asset. Find ids with canton_projects." } : p.name === "signalId" ? { description: "Signal id, from canton_changes." } : {}) }])),
    },
  };
});
export const openaiTools = () => JSON.stringify(tools().map((t) => ({ type: "function", function: { name: t.name, description: t.description, parameters: t.schema } })), null, 2);
export const anthropicTools = () => JSON.stringify(tools().map((t) => ({ name: t.name, description: t.description, input_schema: t.schema })), null, 2);

/** Runs a tool call from either provider. */
export const toolRunner = () => `const PATHS = {
${TOOL_METHODS.map((m) => `  canton_${m.py}: "${m.path}",`).join("\n")}
};

// name and args come from the model's tool call. Send the returned text back as the tool result.
export async function runCantonTool(name, args) {
  let path = PATHS[name];
  if (!path) return "Unknown tool";
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(args)) {
    if (path.includes(\`{\${key}}\`)) path = path.replace(\`{\${key}}\`, encodeURIComponent(String(value)));
    else if (value !== undefined && value !== null) query.set(key, String(value));
  }
  const res = await fetch(\`${BASE}\${path}?\${query}\`, { headers: { "x-api-key": process.env.CANTON_API_KEY } });
  return res.text(); // errors come back as {"error":{"code","message"}}, which the model can read
}
`;

export const mcpSetups = [
  { name: "Claude Code", note: "Run once in your terminal.", code: `claude mcp add --transport http canton-signals ${MCP_URL}` },
  { name: "Cursor", note: "Add to .cursor/mcp.json in your project, or ~/.cursor/mcp.json for every project.", code: JSON.stringify({ mcpServers: { "canton-signals": { url: MCP_URL } } }, null, 2) },
  { name: "VS Code", note: "Add to .vscode/mcp.json.", code: JSON.stringify({ servers: { "canton-signals": { type: "http", url: MCP_URL } } }, null, 2) },
] as const;

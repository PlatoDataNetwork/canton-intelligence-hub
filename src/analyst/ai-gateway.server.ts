/**
 * The Lovable AI Gateway, which is where this dashboard's generated content comes from.
 *
 * Ported from infiniti-terminal's `src/lib/ai-gateway.server.ts`, trimmed to what this console needs:
 * this page makes one non-streaming call per question, so the streaming run-id plumbing that wraps a
 * `Response` body there is not carried over. The run-id header is still sent and read, because that is
 * how a request is traced back on Lovable's side.
 *
 * Two ways in, in order:
 *   - `LOVABLE_API_KEY` → straight to the gateway.
 *   - `AI_PROXY_URL` + `AI_PROXY_SECRET` → the ai-proxy route hosted on the Lovable app, for a
 *     deployment that holds no key of its own.
 * Neither set means the analyst is unconfigured, and the console says so rather than failing.
 *
 * The gateway is OpenAI-compatible, so it is reached through `@ai-sdk/openai-compatible` and the model
 * is a plain string.
 */
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";

const RUN_ID = "X-Lovable-AIG-Run-ID";

/** The model this console asks for. Same one the terminal's research console uses. */
export const ANALYST_MODEL = "google/gemini-3.6-flash";

/** A direct gateway key, under any of the names these deployments have used. */
export function getAiGatewayKey(): string {
  const e = typeof process !== "undefined" ? process.env : {};
  return (
    e["LOVABLE_API_KEY"]?.trim() ||
    e["LOVABLE_AI_GATEWAY_KEY"]?.trim() ||
    e["INFINITI"]?.trim() ||
    e["infiniti"]?.trim() ||
    ""
  );
}

export type Transport = { baseURL: string; headers: Record<string, string> };

/** Where AI requests go, or null when nothing is configured. */
export function resolveAiGatewayTransport(lovableApiKey?: string): Transport | null {
  const e = typeof process !== "undefined" ? process.env : {};
  const key = lovableApiKey?.trim() || getAiGatewayKey();
  if (key)
    return {
      baseURL: "https://ai.gateway.lovable.dev/v1",
      headers: { "Lovable-API-Key": key, "X-Lovable-AIG-SDK": "vercel-ai-sdk" },
    };

  const proxyUrl = e["AI_PROXY_URL"]?.trim();
  const proxySecret = e["AI_PROXY_SECRET"]?.trim();
  if (proxyUrl && proxySecret)
    return {
      baseURL: `${proxyUrl.replace(/\/+$/, "")}/v1`,
      headers: { "X-AI-Proxy-Secret": proxySecret, "X-Lovable-AIG-SDK": "vercel-ai-sdk" },
    };

  return null;
}

/** True when this server can reach the gateway, directly or through the proxy. */
export const hasAiGatewayAccess = (lovableApiKey?: string) =>
  resolveAiGatewayTransport(lovableApiKey) !== null;

/** Sends the run id on the way out and keeps whatever the gateway sends back, for tracing. */
function runIdFetch(initial?: string) {
  let runId = initial?.trim() || undefined;
  return {
    fetch: async (input: Parameters<typeof fetch>[0], init?: Parameters<typeof fetch>[1]) => {
      const headers = new Headers(init?.headers);
      if (runId && !headers.has(RUN_ID)) headers.set(RUN_ID, runId);
      const response = await fetch(input, { ...init, headers });
      runId = response.headers.get(RUN_ID)?.trim() || runId;
      return response;
    },
    getRunId: () => runId,
  };
}

export function createLovableAiGatewayProvider(lovableApiKey?: string, initialRunId?: string) {
  const transport = resolveAiGatewayTransport(lovableApiKey);
  if (!transport)
    throw new Error(
      "AI gateway is not configured. Set LOVABLE_API_KEY, or AI_PROXY_URL + AI_PROXY_SECRET.",
    );
  const f = runIdFetch(initialRunId);
  const provider = createOpenAICompatible({
    name: "lovable",
    baseURL: transport.baseURL,
    headers: transport.headers,
    fetch: f.fetch,
  });
  return Object.assign(provider, { getRunId: f.getRunId });
}

/** The run id a browser request carries, so one reader's question can be traced end to end. */
export const getLovableAiGatewayRunId = (request: Request) =>
  request.headers.get(RUN_ID)?.trim() || undefined;

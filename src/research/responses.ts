/* Lovable AI Gateway — OpenAI Responses helper (Vercel AI SDK).
   Copied from the gateway skill's TanStack recipe; local imports keep their .ts
   extension because tsconfig sets allowImportingTsExtensions.
   Only ever imported from inside a server route handler body. */

import { createOpenAI } from "@ai-sdk/openai";
import { streamText, type ModelMessage } from "ai";

import {
  createLovableAiGatewayRunIdFetch,
  getLovableAiGatewayRunId,
  withLovableAiGatewayRunIdHeader,
} from "./run-id.ts";

export const LOVABLE_AI_GATEWAY = "https://ai.gateway.lovable.dev/v1";
export const RESEARCH_MODEL = "openai/gpt-6-astra";

export type ResponsesConfig = {
  baseURL: string;
  apiKey: string;
  model: string;
};

/**
 * The OpenAI-style base URL for a gateway address. The Lovable gateway needs /v1; this project's own
 * /api/public/ai-proxy (used on external hosts such as Vercel) already maps to the gateway's /v1, so adding
 * /v1 there would ask the gateway for /v1/v1/... and get "Not Found".
 */
export function responsesBaseURL(baseURL: string): string {
  const base = baseURL.replace(/\/+$/, "");
  if (/\/api\/public\/ai-proxy$/.test(base)) return base;
  return `${base.replace(/\/v1$/, "")}/v1`;
}

export function createResponsesCall(
  request: Request,
  config: ResponsesConfig,
  messages: ModelMessage[],
  instructions?: string,
  existingRunIdFetch?: ReturnType<typeof createLovableAiGatewayRunIdFetch>,
) {
  const runIdFetch = existingRunIdFetch ?? createLovableAiGatewayRunIdFetch(getLovableAiGatewayRunId(request));
  const provider = createOpenAI({
    baseURL: responsesBaseURL(config.baseURL),
    apiKey: config.apiKey,
    headers: { "Lovable-API-Key": config.apiKey, "X-Lovable-AIG-SDK": "vercel-ai-sdk" },
    fetch: runIdFetch.fetch,
  });

  const result = streamText({
    model: provider.responses(config.model),
    ...(instructions ? { instructions } : {}),
    messages,
    abortSignal: request.signal,
    providerOptions: {
      openai: {
        store: false,
        forceReasoning: true,
        reasoningEffort: "medium",
        reasoningSummary: "auto",
        include: ["reasoning.encrypted_content"],
      },
    },
  });

  return { result, runIdFetch };
}

export { withLovableAiGatewayRunIdHeader };

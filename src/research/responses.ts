/* OpenAI Responses helper (Vercel AI SDK), shared by the research, chat and writing features.
   Only ever imported from inside a server route handler body. */

import { createOpenAI } from "@ai-sdk/openai";
import { streamText, type ModelMessage } from "ai";

import { AI_MODEL, OPENAI_BASE_URL, openaiFetch } from "@/lib/server/ai-gateway";

export const RESEARCH_MODEL = AI_MODEL;

export type ResponsesConfig = { apiKey: string; model: string };

export function openaiModel(config: ResponsesConfig) {
  return createOpenAI({ baseURL: OPENAI_BASE_URL, apiKey: config.apiKey, fetch: openaiFetch }).responses(config.model);
}

/* store:false keeps visitors' questions out of OpenAI's stored responses. */
export const OPENAI_OPTIONS = {
  openai: { store: false, forceReasoning: true, reasoningEffort: "medium", include: ["reasoning.encrypted_content"] },
};

/* The SDK replaces a refused request with a generic "no output" error and ends the text stream quietly. Callers need
   the real one: the writing jobs pause on 402/403 and the research page explains the problem. */
export function createResponsesCall(request: Request, config: ResponsesConfig, messages: ModelMessage[], instructions?: string) {
  let failure: unknown;
  const stream = streamText({
    model: openaiModel(config),
    ...(instructions ? { instructions } : {}),
    messages,
    abortSignal: request.signal,
    providerOptions: OPENAI_OPTIONS,
    onError: ({ error }) => {
      failure ??= error;
      console.error(`AI call failed [${(error as { statusCode?: number })?.statusCode ?? "?"}]`);
    },
  });
  const result = {
    get text(): Promise<string> {
      return Promise.resolve(stream.text).catch((error: unknown) => { throw failure ?? error; });
    },
    get textStream(): AsyncIterable<string> {
      return (async function* () {
        yield* stream.textStream;
        if (failure) throw failure;
      })();
    },
    toTextStreamResponse: (init?: ResponseInit) => stream.toTextStreamResponse(init),
  };
  return { result };
}

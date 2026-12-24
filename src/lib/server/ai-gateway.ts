/* Where server code reaches the AI: OpenAI directly, on every host (Lovable and Vercel), with OPENAI_API_KEY.
   Read only inside handlers; the key must never reach browser code. */
export const OPENAI_BASE_URL = "https://api.openai.com/v1";
export const AI_MODEL = "gpt-6.1-terra";

export function aiGateway(): { apiKey: string } | null {
  const apiKey = process.env["OPENAI_API_KEY"]?.trim();
  return apiKey ? { apiKey } : null;
}

/* OpenAI reports an empty balance as 429, the same as "slow down". Callers pause on 402 and retry on 429, so an
   exhausted quota is passed on as 402; otherwise the writing jobs would keep retrying an account with no credit. */
export const openaiFetch: typeof fetch = async (input, init) => {
  const response = await globalThis.fetch(input, init);
  if (response.status !== 429) return response;
  const body = await response.text();
  const status = /insufficient_quota|billing_hard_limit/.test(body) ? 402 : 429;
  const headers = new Headers(response.headers);
  headers.delete("content-encoding");
  headers.delete("content-length");
  return new Response(body, { status, headers });
};

type ChatBody = {
  messages: { role: string; content: string }[];
  tools?: { type: string; function: { name: string; description?: string; parameters?: unknown } }[];
  tool_choice?: { type: string; function: { name: string } };
  response_format?: { type: "json_object" };
};

/* One-shot call for the older tools, which are written against the chat-completions shape. The model only accepts
   tools through the Responses API, so the request goes there and the reply is handed back in the shape they read. */
export async function aiChat(apiKey: string, body: ChatBody): Promise<Response> {
  const system = body.messages.filter((m) => m.role === "system").map((m) => m.content).join("\n\n");
  const response = await openaiFetch(`${OPENAI_BASE_URL}/responses`, {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: AI_MODEL,
      store: false,
      reasoning: { effort: "low" },
      ...(system ? { instructions: system } : {}),
      input: body.messages.filter((m) => m.role !== "system"),
      ...(body.tools ? { tools: body.tools.map((t) => ({ type: "function", strict: false, ...t.function })) } : {}),
      ...(body.tool_choice ? { tool_choice: { type: "function", name: body.tool_choice.function.name } } : {}),
      ...(body.response_format ? { text: { format: body.response_format } } : {}),
    }),
  });
  if (!response.ok) return response;
  const data = (await response.json()) as {
    output?: { type: string; call_id?: string; name?: string; arguments?: string; content?: { type: string; text?: string }[] }[];
  };
  const output = data.output ?? [];
  const content = output.filter((o) => o.type === "message").flatMap((o) => o.content ?? [])
    .filter((c) => c.type === "output_text").map((c) => c.text ?? "").join("");
  const calls = output.filter((o) => o.type === "function_call")
    .map((o) => ({ id: o.call_id, type: "function", function: { name: o.name, arguments: o.arguments } }));
  return Response.json({ choices: [{ message: { role: "assistant", content, ...(calls.length ? { tool_calls: calls } : {}) } }] });
}

export type WebResearch = { content: string; citations: string[] };

/* A live web search written up by the model, with the addresses it cited. Searches are billed per call, hence the cap. */
export async function webResearch(apiKey: string, ask: { instructions: string; input: string; maxSearches: number }): Promise<WebResearch> {
  const response = await openaiFetch(`${OPENAI_BASE_URL}/responses`, {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: AI_MODEL,
      store: false,
      reasoning: { effort: "low" },
      instructions: ask.instructions,
      input: ask.input,
      tools: [{ type: "web_search", search_context_size: "low" }],
      max_tool_calls: ask.maxSearches,
    }),
    signal: AbortSignal.timeout(150_000),
  });
  if (!response.ok) throw new Error(`web research failed [${response.status}]: ${(await response.text()).slice(0, 300)}`);
  const data = (await response.json()) as {
    output?: { type: string; content?: { type: string; text?: string; annotations?: { type: string; url?: string }[] }[] }[];
  };
  const parts = (data.output ?? []).filter((o) => o.type === "message").flatMap((o) => o.content ?? []).filter((c) => c.type === "output_text");
  const content = parts.map((c) => c.text ?? "").join("");
  const citations = [...new Set(parts.flatMap((c) => c.annotations ?? []).filter((a) => a.type === "url_citation" && a.url)
    .map((a) => a.url!.replace(/([?&])utm_source=openai(&|(?=#)|$)/, (_, lead: string, end: string) => (end ? lead : ""))))];
  // Without a source nothing in the text can be checked, so it must not be shown as research.
  if (!content || !citations.length) throw new Error("web research returned no sourced text");
  return { content, citations };
}

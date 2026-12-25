/* Every AI feature calls OpenAI directly. These run the real request code against a stand-in for OpenAI's server. */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { runAgent, type AgentEvent } from "@/agent/agent";
import { aiChat, aiGateway } from "@/lib/server/ai-gateway";
import { createResponsesCall, RESEARCH_MODEL } from "@/research/responses";

type Sent = { url: string; auth: string | null; body: Record<string, any> };
let sent: Sent[] = [];
let replies: Response[] = [];

const sse = (events: Record<string, unknown>[]) =>
  new Response(events.map((e) => `data: ${JSON.stringify(e)}\n\n`).join(""), { headers: { "content-type": "text/event-stream" } });
const created = { type: "response.created", response: { id: "r1", created_at: 1, model: "gpt-6.1-terra" } };
const completed = { type: "response.completed", response: { usage: { input_tokens: 1, output_tokens: 1 } } };
const textReply = (text: string) => sse([created,
  { type: "response.output_item.added", output_index: 0, item: { type: "message", id: "m1" } },
  { type: "response.output_text.delta", item_id: "m1", output_index: 0, content_index: 0, delta: text },
  { type: "response.output_item.done", output_index: 0, item: { type: "message", id: "m1" } }, completed]);
const toolReply = (name: string, args: object) => sse([created,
  { type: "response.output_item.added", output_index: 0, item: { type: "function_call", id: "f1", call_id: "c1", name, arguments: "" } },
  { type: "response.output_item.done", output_index: 0, item: { type: "function_call", id: "f1", call_id: "c1", name, arguments: JSON.stringify(args), status: "completed" } }, completed]);
const refuse = (status: number, code: string) => Response.json({ error: { message: `Problem with key sk-secret-part (${code})`, type: code, code } }, { status });

beforeEach(() => {
  sent = []; replies = [];
  vi.stubEnv("OPENAI_API_KEY", "test-only");
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.stubGlobal("fetch", vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    sent.push({ url: String(input), auth: new Headers(init?.headers).get("authorization"), body: JSON.parse(String(init?.body)) });
    return replies.shift() ?? new Response("unexpected call", { status: 500 });
  }));
});
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.restoreAllMocks(); });

const ask = async () => {
  const events: AgentEvent[] = [];
  await runAgent([{ role: "user", content: "How many projects are there?" }], (e) => events.push(e));
  return events;
};

describe("the Canton Agent on OpenAI", () => {
  it("runs a tool, sends its result back and streams the answer", async () => {
    replies = [toolReply("ecosystem_stats", {}), textReply("There are many projects.")];
    const events = await ask();
    expect(sent.map((s) => s.url)).toEqual(Array(2).fill("https://api.openai.com/v1/responses"));
    expect(sent[0]!.auth).toBe("Bearer test-only");
    expect(sent[0]!.body).toMatchObject({ model: "gpt-6.1-terra", store: false, stream: true });
    expect(sent[0]!.body["tools"].map((t: { name: string }) => t.name)).toContain("search_knowledge");
    expect(JSON.stringify(sent[1]!.body["input"])).toContain("function_call_output");
    expect(events).toContainEqual({ type: "status", text: "Counting the ecosystem", via: "site" });
    expect(events.at(-1)).toEqual({ type: "done", text: "There are many projects.", sources: [] });
  });

  it("never shows a provider error to visitors", async () => {
    replies = [refuse(401, "invalid_api_key")];
    const events = await ask();
    expect(events.at(-1)?.type).toBe("error");
    expect(JSON.stringify(events)).not.toContain("sk-secret-part");
  });

  it("says so when no key is set, without calling out", async () => {
    vi.stubEnv("OPENAI_API_KEY", "");
    expect(aiGateway()).toBeNull();
    expect((await ask())[0]?.type).toBe("error");
    expect(sent).toHaveLength(0);
  });
});

describe("shared calls", () => {
  it("reports an exhausted balance as 402, so the writing jobs pause instead of retrying", async () => {
    replies = [refuse(429, "insufficient_quota")];
    let status: number | undefined;
    const { result } = createResponsesCall(new Request("https://canton.w3ai.io"), { apiKey: "test-only", model: RESEARCH_MODEL }, [{ role: "user", content: "Hi" }]);
    try { await result.text; } catch (e) { status = (e as { statusCode?: number }).statusCode; }
    expect(status).toBe(402);
    expect(sent).toHaveLength(1);
  });

  it("passes a refusal through the text stream instead of ending with a blank answer", async () => {
    replies = [refuse(403, "model_not_found")];
    const { result } = createResponsesCall(new Request("https://canton.w3ai.io"), { apiKey: "test-only", model: RESEARCH_MODEL }, [{ role: "user", content: "Hi" }]);
    await expect((async () => { for await (const _ of result.textStream) { /* drain */ } })()).rejects.toMatchObject({ statusCode: 403 });
  });

  it("keeps an ordinary rate limit as 429", async () => {
    replies = [refuse(429, "rate_limit_exceeded")];
    expect((await aiChat("test-only", { messages: [{ role: "user", content: "Hi" }] })).status).toBe(429);
  });

  it("gives the older tools the reply shape they read", async () => {
    replies = [Response.json({ output: [
      { type: "reasoning" },
      { type: "message", content: [{ type: "output_text", text: "Summary" }] },
      { type: "function_call", call_id: "c1", name: "submit", arguments: "{\"a\":1}" },
    ] })];
    const res = await aiChat("test-only", {
      messages: [{ role: "system", content: "Be brief" }, { role: "user", content: "Go" }],
      tools: [{ type: "function", function: { name: "submit", parameters: { type: "object" } } }],
      tool_choice: { type: "function", function: { name: "submit" } },
    });
    const message = (await res.json()).choices[0].message;
    expect(message.content).toBe("Summary");
    expect(message.tool_calls[0].function).toEqual({ name: "submit", arguments: "{\"a\":1}" });
    expect(sent[0]!.body).toMatchObject({ instructions: "Be brief", input: [{ role: "user", content: "Go" }], tool_choice: { type: "function", name: "submit" } });
    expect(sent[0]!.body["tools"][0]).toMatchObject({ type: "function", name: "submit", strict: false });
  });
});

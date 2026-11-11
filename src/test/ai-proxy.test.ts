import { afterEach, describe, expect, it, vi } from "vitest";
import { handleAiProxy } from "@/analyst/ai-proxy.server";

afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
function setup() {
  vi.stubEnv("AI_PROXY_SECRET", "test-relay-token");
  vi.stubEnv("LOVABLE_API_KEY", "test-gateway-key");
  return vi.fn().mockResolvedValue(new Response("data: streamed\n\n", {
    headers: { "content-type": "text/event-stream", "x-lovable-aig-run-id": "upstream-run" },
  }));
}
function request(body = '{"stream":true}', authenticated = true) {
  return new Request("https://relay.example/api/public/ai-proxy/v1/chat/completions", {
    method: "POST", body,
    headers: { "content-type": "application/json",
      ...(authenticated ? { "X-AI-Proxy-Secret": "test-relay-token" } : {}) },
  });
}
describe("Analyst AI proxy", () => {
  it("rejects unauthenticated calls before spending AI credits", async () => {
    const fetchMock = setup(); vi.stubGlobal("fetch", fetchMock);
    expect((await handleAiProxy(request(undefined, false), "chat/completions")).status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it("cannot forward arbitrary paths", async () => {
    const fetchMock = setup(); vi.stubGlobal("fetch", fetchMock);
    expect((await handleAiProxy(request(), "responses")).status).toBe(404);
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it("accepts only the proper method for each endpoint", async () => {
    setup();
    expect((await handleAiProxy(request(), "models")).status).toBe(405);
  });
  it("caps requests at 256 KiB", async () => {
    const fetchMock = setup(); vi.stubGlobal("fetch", fetchMock);
    expect((await handleAiProxy(request("a".repeat(256 * 1024 + 1)), "chat/completions")).status).toBe(413);
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it("rejects invalid JSON before contacting the gateway", async () => {
    const fetchMock = setup(); vi.stubGlobal("fetch", fetchMock);
    expect((await handleAiProxy(request("not JSON"), "chat/completions")).status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it("streams the gateway response and propagates cancellation without leaking the relay secret", async () => {
    const fetchMock = setup(); vi.stubGlobal("fetch", fetchMock);
    const input = request();
    const response = await handleAiProxy(input, "chat/completions");
    expect(await response.text()).toBe("data: streamed\n\n");
    expect(response.headers.get("x-lovable-aig-run-id")).toBe("upstream-run");
    const call = fetchMock.mock.calls[0];
    if (!call) throw new Error("Expected a gateway request");
    const [url, options] = call;
    expect(url).toBe("https://ai.gateway.lovable.dev/v1/chat/completions");
    expect(options.signal).toBe(input.signal);
    expect(options.headers.get("Lovable-API-Key")).toBe("test-gateway-key");
    expect(options.headers.has("X-AI-Proxy-Secret")).toBe(false);
    expect(response.headers.has("Lovable-API-Key")).toBe(false);
  });
  it("preserves a terminal denial and does not retry it", async () => {
    setup();
    const fetchMock = vi.fn().mockResolvedValue(new Response('{"error":{"message":"Access denied"}}', {
      status: 403, headers: { "content-type": "application/json", "retry-after": "20" },
    }));
    vi.stubGlobal("fetch", fetchMock);
    const response = await handleAiProxy(request(), "chat/completions");
    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({ error: { message: "Access denied" } });
    expect(response.headers.get("retry-after")).toBe("20");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
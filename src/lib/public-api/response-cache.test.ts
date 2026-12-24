import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("@/lib/server/background", () => ({ runInBackground: (task: () => Promise<unknown>) => task() }));
const answer = (body: string, keep = true, status = 200) => async () => ({ response: new Response(body, { status, headers: { "X-Test": body } }), keep });

describe("shared answer cache", () => {
  beforeEach(() => { vi.resetModules(); vi.useFakeTimers(); });
  afterEach(() => vi.useRealTimers());
  it("reuses a fresh answer, then serves the old one while a new one is built", async () => {
    const { cachedAnswer } = await import("./response-cache");
    expect(await (await cachedAnswer("k", answer("one"))).text()).toBe("one");
    const again = await cachedAnswer("k", answer("two"));
    expect(await again.text()).toBe("one");
    expect(again.headers.get("x-test")).toBe("one");
    vi.advanceTimersByTime(61_000);
    expect(await (await cachedAnswer("k", answer("three"))).text()).toBe("one");
    expect(await (await cachedAnswer("k", answer("four"))).text()).toBe("three");
    vi.advanceTimersByTime(601_000);
    expect(await (await cachedAnswer("k", answer("five"))).text()).toBe("five");
  });
  it("never keeps an incomplete or failed answer, and keeps selections apart", async () => {
    const { cachedAnswer } = await import("./response-cache");
    expect(await (await cachedAnswer("a", answer("partial", false))).text()).toBe("partial");
    expect((await cachedAnswer("a", answer("bad", true, 502))).status).toBe(502);
    expect(await (await cachedAnswer("a", answer("good"))).text()).toBe("good");
    expect(await (await cachedAnswer("b", answer("other"))).text()).toBe("other");
  });
});

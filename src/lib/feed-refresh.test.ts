import { afterEach, describe, expect, it, vi } from "vitest";
import { mergeFeedItems, startFeedRefresh, watchFeedItems } from "./feed-refresh";

afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe("completed-drop readers", () => {
  it("does not wait for the full archive before showing a completed drop", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("fetch", vi.fn((url: string) => url.includes("updates=1")
      ? Promise.resolve(Response.json({ items: [{ id: "drop", title: "Completed" }] }))
      : new Promise(() => {})));
    const receive = vi.fn();
    const stop = watchFeedItems(receive);
    await vi.advanceTimersByTimeAsync(1);
    expect(receive).toHaveBeenCalledWith([{ id: "drop", title: "Completed" }], true);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(receive).toHaveBeenCalledTimes(2);
    stop();
    expect(mergeFeedItems([{ id: "old", title: "Old" }], [{ id: "drop", title: "Completed" }, { id: "old", title: "Updated" }])).toEqual([{ id: "old", title: "Updated" }, { id: "drop", title: "Completed" }]);
  });
  it("checks immediately and again within one minute", async () => {
    vi.useFakeTimers();
    const read = vi.fn(async () => undefined);
    const stop = startFeedRefresh(read);
    expect(read).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(59_999);
    expect(read).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(read).toHaveBeenCalledTimes(2);
    stop();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(read).toHaveBeenCalledTimes(2);
  });

  it("does not poll hidden pages and checks as soon as they return", async () => {
    vi.useFakeTimers();
    let hidden = true;
    vi.spyOn(document, "hidden", "get").mockImplementation(() => hidden);
    const read = vi.fn(async () => undefined);
    const stop = startFeedRefresh(read);
    await vi.advanceTimersByTimeAsync(15 * 60_000);
    expect(read).not.toHaveBeenCalled();
    hidden = false;
    document.dispatchEvent(new Event("visibilitychange"));
    expect(read).toHaveBeenCalledTimes(1);
    stop();
  });

  it("never overlaps requests and retries a failed read", async () => {
    vi.useFakeTimers();
    let release: (() => void) | undefined;
    const read = vi.fn(() => new Promise<void>((resolve) => { release = resolve; }));
    const stop = startFeedRefresh(read);
    await vi.advanceTimersByTimeAsync(120_000);
    expect(read).toHaveBeenCalledTimes(1);
    release?.();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(read).toHaveBeenCalledTimes(2);
    release?.();
    stop();
    const failed = vi.fn(async () => { throw new Error("offline"); });
    const retryStop = startFeedRefresh(failed);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(failed).toHaveBeenCalledTimes(2);
    retryStop();
  });
});
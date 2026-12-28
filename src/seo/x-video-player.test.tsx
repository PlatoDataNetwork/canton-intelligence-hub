import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { X_VIDEO_IDS } from "./x-video-data";
vi.mock("@/admin/admin-fetch", () => ({ adminFetch: (path: string, init?: RequestInit) => fetch(path, init) }));
const mocks = vi.hoisted(() => ({ load: vi.fn() }));
vi.mock("./x-video-data", async (original) => ({ ...await original<typeof import("./x-video-data")>(), loadXWidgets: mocks.load }));
import { XVideoResults } from "./XVideoResults";
let create: ReturnType<typeof vi.fn>;
beforeEach(() => {
  vi.useFakeTimers();
  create = vi.fn();
  mocks.load.mockReset().mockResolvedValue({ widgets: { createTweet: create } });
  vi.stubGlobal("fetch", vi.fn(async () => Response.json({ text: "Saved post", metrics: { likes: 4 }, fetchedAt: "2026-12-27", author: { name: "Canton Signals", username: "CantonSignals" }, media: { previewUrl: "https://pbs.twimg.com/a.jpg", width: 1280, height: 720 } })));
});
afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals(); });
async function start() {
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><XVideoResults /></QueryClientProvider>);
  await act(async () => { await vi.advanceTimersByTimeAsync(1); });
  return X_VIDEO_IDS.map((id) => within(screen.getByRole("region", { name: `X video post results ${id}` })));
}
it("loads only on Play with a visible container, waits 30 seconds and retries", async () => {
  create.mockImplementation((_id: string, box: HTMLElement) => {
    expect(box).toBeVisible();
    expect(box).not.toHaveAttribute("hidden");
    expect(box.parentElement).toBeVisible();
    expect(box.parentElement).not.toHaveAttribute("hidden");
    return new Promise(() => {});
  });
  const posts = await start();
  expect(mocks.load).not.toHaveBeenCalled();
  fireEvent.click(posts[0]!.getByRole("button", { name: "Play video" }));
  await act(async () => {});
  expect(posts[0]!.getByRole("status")).toHaveTextContent("Loading video from X");
  expect(posts[0]!.queryByAltText("Video preview")).toBeNull();
  await act(async () => { await vi.advanceTimersByTimeAsync(29_999); });
  expect(posts[0]!.queryByText("This video could not be played here.")).toBeNull();
  await act(async () => { await vi.advanceTimersByTimeAsync(1); });
  expect(posts[0]!.getByRole("button", { name: "Try again" })).toBeVisible();
  fireEvent.click(posts[0]!.getByRole("button", { name: "Try again" }));
  await act(async () => {});
  expect(mocks.load).toHaveBeenCalledTimes(2);
});
it.each(["script", "empty"])("shows the fallback on %s failure", async (kind) => {
  if (kind === "script") mocks.load.mockRejectedValue(new Error("blocked"));
  else create.mockResolvedValue(undefined);
  const posts = await start();
  fireEvent.click(posts[0]!.getByRole("button", { name: "Play video" }));
  await act(async () => {});
  expect(posts[0]!.getByText("This video could not be played here.")).toBeVisible();
});
it("replaces the card, passes theme/privacy, preserves refresh and removes previous player", async () => {
  document.documentElement.dataset["theme"] = "light";
  create.mockImplementation(async (_id: string, box: HTMLElement) => { const post = document.createElement("iframe"); post.title = "Official X post"; box.append(post); return post; });
  const posts = await start();
  fireEvent.click(posts[0]!.getByRole("button", { name: "Play video" }));
  await act(async () => {});
  expect(create).toHaveBeenCalledWith(X_VIDEO_IDS[0], expect.any(HTMLElement), { conversation: "none", dnt: true, align: "center", theme: "light" });
  expect(posts[0]!.getByText("Saved post")).not.toBeVisible();
  fireEvent.click(posts[0]!.getByRole("button", { name: "Refresh X results" }));
  await act(async () => { await vi.advanceTimersByTimeAsync(1); });
  expect(create).toHaveBeenCalledTimes(1);
  fireEvent.click(posts[1]!.getByRole("button", { name: "Play video" }));
  await act(async () => {});
  expect(document.querySelectorAll("iframe")).toHaveLength(1);
  expect(posts[0]!.getByText("Saved post")).toBeVisible();
  cleanup();
  expect(document.querySelectorAll("iframe")).toHaveLength(0);
});

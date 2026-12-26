import { beforeEach, describe, expect, it, vi } from "vitest";

const refresh = vi.fn();
let finishPull: (() => void) | undefined;
vi.mock("@/integrations/supabase/cron-auth", () => ({ authenticateCronRequest: async () => null }));
vi.mock("@/seo/botric-snapshot.server", () => ({ refreshAnalyticsSnapshot: () => refresh() }));
vi.mock("@/lib/server/background", () => ({
  runInBackground: async (task: () => Promise<unknown>) => { void task(); return { background: true }; },
}));

type Handler = (ctx: { request: Request }) => Promise<Response>;
async function post() {
  const { Route } = await import("@/routes/api/public/analytics-sync");
  const handlers = (Route.options as unknown as { server: { handlers: { POST: Handler } } }).server.handlers;
  return handlers.POST({ request: new Request("https://example.com/api/public/analytics-sync", { method: "POST" }) });
}

describe("daily Analytics refresh call", () => {
  beforeEach(() => { refresh.mockReset(); finishPull = undefined; });

  it("answers at once while a slow pull keeps running", async () => {
    refresh.mockImplementation(() => new Promise((resolve) => { finishPull = () => resolve({ saved: true, fetchedAt: "2026-12-26T06:00:30Z", errors: 0 }); }));
    const response = await post();
    expect(response.status).toBe(202);
    expect(await response.json()).toEqual({ started: true });
    await vi.waitFor(() => expect(refresh).toHaveBeenCalledTimes(1));
    finishPull?.();
  });

  it("does not turn a failed pull into an unhandled error", async () => {
    refresh.mockRejectedValue(new Error("Botric down"));
    const response = await post();
    expect(response.status).toBe(202);
    await vi.waitFor(() => expect(refresh).toHaveBeenCalledTimes(1));
  });
});

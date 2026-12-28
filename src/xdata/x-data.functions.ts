import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { XDataView, XPostsPage, XRefreshOutcome } from "./x-history";

// Administrators only: adminCall checks the caller's token and role before anything is read, and on hosts
// without backend credentials (canton.w3ai.io) asks the same address on the Lovable host with that token.
const PATH = "/api/public/x-data";

export const getXData = createServerFn({ method: "GET" }).handler(async (): Promise<XDataView> => {
  const { adminCall } = await import("@/admin/admin.server");
  return adminCall<XDataView>(PATH, async () => {
    const m = await import("./x-history.server");
    const view = await m.readXView();
    await m.kickXStep();
    return view;
  });
});

export const getXPosts = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ before: z.string().regex(/^\d{1,25}$/), limit: z.number().int().min(1).max(1000) }).parse(d))
  .handler(async ({ data }): Promise<XPostsPage> => {
    const { adminCall } = await import("@/admin/admin.server");
    return adminCall<XPostsPage>(`${PATH}?before=${data.before}&limit=${data.limit}`, async () => {
      const { readXPosts } = await import("./x-history.server");
      return readXPosts(data.before, data.limit);
    });
  });

/** Forced refresh, at most every 5 minutes (the server enforces it). */
export const refreshXData = createServerFn({ method: "POST" }).handler(async (): Promise<XDataView & { refresh: XRefreshOutcome | null }> => {
  const { adminCall } = await import("@/admin/admin.server");
  return adminCall<XDataView & { refresh: XRefreshOutcome | null }>(`${PATH}?refresh=1`, async () => {
    const { refreshXView } = await import("./x-history.server");
    return refreshXView();
  });
});

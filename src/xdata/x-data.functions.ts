import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { XDataView, XPostsPage, XRefreshOutcome } from "./x-history";

// External hosts (canton.w3ai.io on Vercel) lack backend admin credentials; read the same public
// route on the Lovable host instead, passing the same query (paging and ?refresh=1 included).
const UPSTREAM = "https://canton-signals.lovable.app/api/public/x-data";
const local = () => !!process.env["SUPABASE_SERVICE_ROLE_KEY"] && !!process.env["SUPABASE_URL"];
async function upstream<T>(query: string): Promise<T> {
  const r = await fetch(UPSTREAM + query, { signal: AbortSignal.timeout(30_000), headers: { accept: "application/json" } });
  if (!r.ok) throw new Error("X Data is unavailable right now.");
  return (await r.json()) as T;
}

export const getXData = createServerFn({ method: "GET" }).handler(async (): Promise<XDataView> => {
  if (!local()) return upstream<XDataView>("");
  const m = await import("./x-history.server");
  const view = await m.readXView();
  await m.kickXStep();
  return view;
});

export const getXPosts = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ before: z.string().regex(/^\d{1,25}$/), limit: z.number().int().min(1).max(1000) }).parse(d))
  .handler(async ({ data }): Promise<XPostsPage> => {
    if (!local()) return upstream<XPostsPage>(`?before=${data.before}&limit=${data.limit}`);
    const { readXPosts } = await import("./x-history.server");
    return readXPosts(data.before, data.limit);
  });

/** Forced refresh, at most every 5 minutes (the server enforces it). */
export const refreshXData = createServerFn({ method: "POST" }).handler(async (): Promise<XDataView & { refresh: XRefreshOutcome | null }> => {
  if (!local()) return upstream<XDataView & { refresh: XRefreshOutcome | null }>("?refresh=1");
  const { refreshXView } = await import("./x-history.server");
  return refreshXView();
});

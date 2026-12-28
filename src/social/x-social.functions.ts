import { createServerFn } from "@tanstack/react-start";
import type { XDataBundle } from "@/xdata/x-data";

// External hosts (canton.w3ai.io) lack backend credentials and read the public route on the Lovable host.
const UPSTREAM = "https://canton-signals.lovable.app/api/public/x-social";

/** Public: see publicXBundle for what is left out. Reads the stored record only, never X. */
export const getXSocial = createServerFn({ method: "GET" }).handler(async (): Promise<XDataBundle> => {
  if (!process.env["SUPABASE_SERVICE_ROLE_KEY"] || !process.env["SUPABASE_URL"]) {
    const r = await fetch(UPSTREAM, { signal: AbortSignal.timeout(20_000), headers: { accept: "application/json" } });
    if (!r.ok) throw new Error("X posts are unavailable right now.");
    return (await r.json()) as XDataBundle;
  }
  const { readXView } = await import("@/xdata/x-history.server");
  const { publicXBundle } = await import("./x-social");
  return publicXBundle(await readXView());
});

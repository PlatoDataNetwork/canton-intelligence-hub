import { createServerFn } from "@tanstack/react-start";
import type { XDataBundle } from "./x-data";

// External hosts (e.g. the Vercel custom domain) lack backend admin credentials; read the cached
// snapshot from the Lovable host's public route instead of failing the whole page.
const UPSTREAM = "https://canton-signals.lovable.app/api/public/x-data";

async function load(force: boolean): Promise<XDataBundle> {
  if (!process.env["SUPABASE_SERVICE_ROLE_KEY"] || !process.env["SUPABASE_URL"]) {
    const r = await fetch(UPSTREAM, { signal: AbortSignal.timeout(20_000) });
    if (!r.ok) throw new Error(`X Data unavailable (${r.status})`);
    return (await r.json()) as XDataBundle;
  }
  const { readXData } = await import("./x-data.server");
  return readXData(force);
}

export const getXData = createServerFn({ method: "GET" }).handler(async (): Promise<XDataBundle> => load(false));
export const refreshXData = createServerFn({ method: "POST" }).handler(async (): Promise<XDataBundle> => load(true));

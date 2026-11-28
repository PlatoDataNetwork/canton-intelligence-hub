import { createServerFn } from "@tanstack/react-start";

/* eslint-disable @typescript-eslint/no-explicit-any */
export type BotricBundle = {
  fetchedAt: string;
  workspace: any; visibility: any; brand: any; changes: any;
  audit: any; issues: any; aiTraffic: any; ga4: any; gsc: any;
  prompts: any[]; citations: any; competitors: any; sentiment: any; recs: any;
  errors: string[];
};

let cache: { at: number; data: BotricBundle } | null = null;
const TTL = 10 * 60 * 1000;

export const getBotric = createServerFn({ method: "GET" }).handler(async (): Promise<BotricBundle> => {
  if (cache && Date.now() - cache.at < TTL) return cache.data;
  const lk = process.env["LOVABLE_API_KEY"];
  const ck = process.env["UDC_BOTRIC_API_KEY"];
  if (!lk || !ck) throw new Error("Botric connection is not configured");
  const errors: string[] = [];
  const get = async (path: string): Promise<any> => {
    try {
      const r = await fetch(`https://connector-gateway.lovable.dev/udc_botric${path}`, {
        headers: { Authorization: `Bearer ${lk}`, "X-Connection-Api-Key": ck },
      });
      if (!r.ok) { errors.push(`${path} [${r.status}]`); console.error("botric", path, r.status, await r.text()); return null; }
      return (await r.json())?.data ?? null;
    } catch (e) { errors.push(`${path}: ${String(e)}`); return null; }
  };
  const wsList = (await get("/workspaces")) ?? [];
  const workspace = wsList[0];
  if (!workspace) throw new Error("No Botric workspace found");
  const w = `/workspaces/${workspace.id}`;
  const [visibility, brand, changes, audit, aiTraffic, ga4, gsc] = await Promise.all([
    get(`${w}/visibility`), get(`${w}/brand-perception`), get(`${w}/changes`), get(`${w}/audits/latest`),
    get(`${w}/traffic/ai`), get(`${w}/traffic/ga4`), get(`${w}/traffic/search-console`),
  ]);
  const run = visibility?.id;
  const [prompts, citations, competitors, sentiment, recs, issues] = await Promise.all([
    run ? get(`${w}/runs/${run}/prompts?limit=100`) : null,
    run ? get(`${w}/runs/${run}/citations`) : null,
    run ? get(`${w}/runs/${run}/competitors`) : null,
    run ? get(`${w}/runs/${run}/sentiment`) : null,
    run ? get(`${w}/runs/${run}/recommendations`) : null,
    audit?.id ? get(`${w}/audits/${audit.id}/issues`) : null,
  ]);
  const data: BotricBundle = { fetchedAt: new Date().toISOString(), workspace, visibility, brand, changes, audit, issues, aiTraffic, ga4, gsc, prompts: prompts ?? [], citations, competitors, sentiment, recs, errors };
  if (!errors.length) cache = { at: Date.now(), data };
  return data;
});

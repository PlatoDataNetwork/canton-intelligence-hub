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

export async function fetchExternalBotric(
  proxyUrl: string | undefined,
  secret: string | undefined,
  fetcher: typeof fetch = fetch,
): Promise<BotricBundle | null> {
  if (!proxyUrl || !secret) return null;
  const target = new URL(proxyUrl);
  if (target.protocol !== "https:") throw new Error("Analytics proxy address is invalid");
  const response = await fetcher(`${target.origin}/api/public/botric-proxy`, {
    headers: { "X-AI-Proxy-Secret": secret, Accept: "application/json" },
    redirect: "manual",
  });
  if (!response.ok) throw new Error(`Analytics data request failed [${response.status}]`);
  return await response.json() as BotricBundle;
}

export async function readBotricForHost(): Promise<BotricBundle> {
  if (!process.env["LOVABLE_API_KEY"] || !process.env["UDC_BOTRIC_API_KEY"]) {
    const external = await fetchExternalBotric(process.env["AI_PROXY_URL"], process.env["AI_PROXY_SECRET"]);
    if (external) return external;
    throw new Error("Analytics connection is not configured on this host");
  }
  return loadBotric();
}

export async function loadBotric(opts: { fresh?: boolean } = {}): Promise<BotricBundle> {
  if (!opts.fresh && cache && Date.now() - cache.at < TTL) return cache.data;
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
}

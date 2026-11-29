import { createServerFn } from "@tanstack/react-start";
import { loadBotric, type BotricBundle } from "./botric.server";

export type { BotricBundle } from "./botric.server";

/* The Vercel mirror has no connector credentials. Reuse its existing authenticated
   Agent proxy configuration to read the same dashboard bundle from Lovable. */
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

export const getBotric = createServerFn({ method: "GET" }).handler(async (): Promise<BotricBundle> => {
  if (!process.env["LOVABLE_API_KEY"] || !process.env["UDC_BOTRIC_API_KEY"]) {
    const external = await fetchExternalBotric(process.env["AI_PROXY_URL"], process.env["AI_PROXY_SECRET"]);
    if (external) return external;
    throw new Error("Analytics connection is not configured on this host");
  }
  return loadBotric();
});

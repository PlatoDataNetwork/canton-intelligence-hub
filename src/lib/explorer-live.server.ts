import { createExplorerProxy } from "./explorer-proxy";
import { createLiveExplorer } from "./explorer-live";
import chainSeed from "../../public/canton/data/explorer-startup.json";
import fundSeed from "../../public/canton/data/devfund-startup.json";
import rewardSeed from "../../public/canton/data/sv-rewards-startup.json";

/* One set of readers for the Explorer route and the Network page, so both share the same caches and in-flight reads. */
const chain = createLiveExplorer(createExplorerProxy(chainSeed as never));
const fund = createLiveExplorer(createExplorerProxy(fundSeed as never));
const rewards = createLiveExplorer(createExplorerProxy(rewardSeed as never));

/** Public chain data for one allowed path: this host's key first, the Lovable host next, the bundled snapshot last. */
export function readExplorer(request: Request, apiKey: string | undefined): Promise<Response> {
  const path = new URL(request.url).searchParams.get("p") ?? "";
  return (path === "svs/rewards" ? rewards : path === "svs" || path.startsWith("dev-fund") ? fund : chain)(request, apiKey);
}

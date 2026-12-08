import { NETWORKS, OFFICIAL_HOSTS, parseVersions, type Deployment, type Network, type NetworkObservation } from "./network-data";
import startup from "../../public/canton/data/super-validators-startup.json";

// Cache only resolved observations: no cross-request pending fetch promises.
const cache = new Map<Network, NetworkObservation>();
export async function readNetworkStatus(): Promise<NetworkObservation[]> {
  return Promise.all(NETWORKS.map(async (network) => {
    const previous = cache.get(network) ?? startup.find((n) => n.network === network) as NetworkObservation | undefined;
    if (previous && !previous.stale && Date.now() - Date.parse(previous.capturedAt) < 300_000) return previous;
    try {
      const host = OFFICIAL_HOSTS[network];
      const [info, versions] = await Promise.all(["info", "versions"].map((path) => fetch(`${host}/${path}`, { signal: AbortSignal.timeout(8000) })));
      if (!info?.ok || !versions?.ok) throw new Error("Official source unavailable");
      const deployment = await info.json() as Deployment;
      const nodes = parseVersions(await versions.text());
      if (!nodes.length || !deployment.sv?.version || deployment.network !== network) throw new Error("Incomplete official observation");
      const observation: NetworkObservation = { network, capturedAt: new Date().toISOString(), nodes, deployment, stale: false };
      cache.set(network, observation); return observation;
    } catch {
      return previous ? { ...previous, stale: true, error: "Official refresh unavailable; last successful observation retained." } : { network, capturedAt: "", nodes: [], deployment: {}, stale: true, error: "No official observation available." };
    }
  }));
}
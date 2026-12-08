export const NETWORKS = ["mainnet", "testnet", "devnet"] as const;
export type Network = typeof NETWORKS[number];
export type SvNode = { name: string; scanUrl: string; version: string };
export type Deployment = { network?: string; sv?: { version?: string; migration_id?: number; serial_id?: number | string }; synchronizer?: { current?: { version?: string; serial_id?: number | string }; legacy?: { version?: string; serial_id?: number | string } | null; successor?: { version?: string; serial_id?: number | string } | null } };
export type NetworkObservation = { network: Network; capturedAt: string; nodes: SvNode[]; deployment: Deployment; stale: boolean; error?: string };
export const OFFICIAL_HOSTS: Record<Network, string> = {
  mainnet: "https://docs.global.canton.network.sync.global",
  testnet: "https://docs.test.global.canton.network.sync.global",
  devnet: "https://docs.dev.global.canton.network.sync.global",
};
export function parseVersions(csv: string): SvNode[] {
  const seen = new Set<string>();
  return csv.trim().split(/\r?\n/).slice(1).flatMap((line) => {
    const [name, scanUrl, version] = line.split(",").map((v) => v.trim().replace(/^"|"$/g, ""));
    if (!name || !scanUrl || !version || seen.has(name)) return [];
    try { if (new URL(scanUrl).protocol !== "https:") return []; } catch { return []; }
    seen.add(name); return [{ name, scanUrl, version }];
  });
}
export function versionSummary(observation: NetworkObservation) {
  const target = observation.deployment.sv?.version;
  const aligned = target ? observation.nodes.filter((n) => n.version === target).length : 0;
  const versions = new Map<string, number>();
  observation.nodes.forEach((n) => versions.set(n.version, (versions.get(n.version) ?? 0) + 1));
  return { total: observation.nodes.length, aligned, different: target ? observation.nodes.length - aligned : 0, unknown: !target, alignment: target && observation.nodes.length ? aligned / observation.nodes.length * 100 : null, versions: [...versions.entries()].sort((a, b) => b[1] - a[1]) };
}
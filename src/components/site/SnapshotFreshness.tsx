import { useQuery } from "@tanstack/react-query";

type Freshness = { snapshot_at: string | null; snapshot_age_seconds: number | null; snapshot_stale: boolean };
export function SnapshotFreshness({ className = "api-response-note" }: { className?: string }) {
  const { data, isError } = useQuery({
    queryKey: ["public-api-snapshot-freshness"],
    queryFn: async (): Promise<Freshness> => {
      const response = await fetch("/api/public/v2/health", { signal: AbortSignal.timeout(8000) });
      if (!response.ok) throw new Error("Snapshot status unavailable");
      const value = await response.json() as Partial<Freshness>;
      if (typeof value.snapshot_stale !== "boolean") throw new Error("Snapshot status unavailable");
      return { snapshot_at: value.snapshot_at ?? null, snapshot_age_seconds: value.snapshot_age_seconds ?? null, snapshot_stale: value.snapshot_stale };
    },
    staleTime: 30_000,
    refetchInterval: 300_000,
    retry: 1,
  });
  if (!data) return isError ? <p className={className}>API snapshot freshness unavailable.</p> : null;
  const days = data.snapshot_age_seconds === null ? null : Math.floor(data.snapshot_age_seconds / 86400);
  return <p className={className} role="status">API registry snapshot: <strong>{data.snapshot_stale ? "Stale" : "Current"}</strong>{days !== null ? ` · ${days} days old` : " · observation date unknown"}{data.snapshot_at ? ` · observed ${data.snapshot_at.slice(0, 10)}` : ""}. Stale after 24 hours; live Signals collection is separate.</p>;
}

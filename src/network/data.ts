import { useEffect, useState } from "react";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import type { Core, Economy, Governance, Pulse, Stamp, TransferPage, Update } from "./model";
import type { Lookup } from "./source.server";

async function get<T>(query: string, signal: AbortSignal): Promise<T> {
  const r = await fetch(`/api/public/network?${query}`, { signal: AbortSignal.any([signal, AbortSignal.timeout(30_000)]) });
  if (!r.ok) throw new Error(`Network data ${r.status}`);
  return (await r.json()) as T;
}
/** An older copy is shown at once, then checked again until a live read answers. */
const heal = (q: { state: { data?: { asOf: Record<string, Stamp> } | undefined } }) => (q.state.data && Object.values(q.state.data.asOf).some((a) => a.stale) ? 25_000 : false);
const calm = { refetchOnWindowFocus: false, retry: 1, gcTime: 30 * 60_000 } as const;
/** `live` keeps the headline within a minute of the chain while a live view (the Explorer tab) is open and the browser tab is visible. */
export const useCore = (live = false) => useQuery({ queryKey: ["network", "core"], queryFn: ({ signal }) => get<Core>("part=core", signal), staleTime: live ? 45_000 : 5 * 60_000, refetchInterval: live ? 60_000 : heal, refetchIntervalInBackground: false, ...calm });
export const useEconomy = (enabled: boolean) => useQuery({ queryKey: ["network", "economy"], queryFn: ({ signal }) => get<Economy>("part=economy", signal), staleTime: 10 * 60_000, refetchInterval: heal, enabled, ...calm });
export const useGovernance = (enabled: boolean) => useQuery({ queryKey: ["network", "governance"], queryFn: ({ signal }) => get<Governance>("part=governance", signal), staleTime: 10 * 60_000, refetchInterval: heal, enabled, ...calm });
export const useLookup = (q: string) => useQuery({ queryKey: ["network", "lookup", q], queryFn: ({ signal }) => get<Lookup>(`part=lookup&q=${encodeURIComponent(q)}`, signal), staleTime: 5 * 60_000, enabled: q.length > 2, ...calm });
export const useTransfers = (enabled: boolean) => useInfiniteQuery({
  queryKey: ["network", "transfers"], initialPageParam: "", enabled, staleTime: 5 * 60_000, ...calm,
  queryFn: ({ signal, pageParam }) => get<TransferPage>(`part=transfers${pageParam ? `&cursor=${pageParam}` : ""}`, signal),
  getNextPageParam: (last) => (last.next ? String(last.next) : undefined),
});
/** Reads the newest updates every 30 seconds while the Activity view is open and the tab is visible, and keeps what it has seen. */
export function usePulse(enabled: boolean) {
  const q = useQuery({ queryKey: ["network", "pulse"], queryFn: ({ signal }) => get<Pulse>("part=pulse", signal), staleTime: 20_000, enabled, refetchInterval: enabled ? 30_000 : false, refetchIntervalInBackground: false, ...calm });
  const [seen, setSeen] = useState<Update[]>([]);
  useEffect(() => {
    const fresh = q.data?.updates; if (!fresh) return;
    setSeen((old) => [...new Map([...old, ...fresh].map((u) => [u.id, u])).values()].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 400));
  }, [q.data]);
  return { query: q, updates: seen };
}

export type Company = { id: string; name: string; categories?: string[]; descriptions?: { text: string }[]; adoption?: { stage?: string }; relationship_count?: number };
export type Edge = { a: string; b: string; kind: string; evidence: string; url: string };
export type Registry = { generated: string; projects: Company[]; relationships: Edge[] };
export const useRegistry = (enabled: boolean) => useQuery({
  queryKey: ["network", "registry"], enabled, staleTime: Infinity, ...calm,
  queryFn: async ({ signal }) => {
    const r = await fetch("/canton/data/registry.json", { signal }); if (!r.ok) throw new Error("registry");
    const d = await r.json();
    return { generated: String(d.generated ?? ""), projects: Object.values(d.projects) as Company[], relationships: d.relationships as Edge[] } satisfies Registry;
  },
});

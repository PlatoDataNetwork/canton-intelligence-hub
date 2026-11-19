import { useEffect, useState } from "react";

/** One index member as published by /api/public/canton-index. */
export type LiveConstituent = {
  symbol: string;
  name?: string;
  native?: boolean;
  stable?: boolean;
  excluded?: string | null;
  price?: number | null;
  change24h?: number | null;
  changeSinceInception?: number | null;
  target?: number;
  weight?: number;
  units?: number;
};

export type LiveCip = {
  generated: string;
  series: { d: string; v: number }[];
  currentLevel: number;
  liveError: boolean;
  constituents: LiveConstituent[];
};

/** Shared live index reader: one definition, polled on an interval. */
export function useLiveCip(intervalMs = 30_000) {
  const [data, setData] = useState<LiveCip | null>(null);
  useEffect(() => {
    let alive = true;
    const load = () =>
      fetch("/api/public/canton-index", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((j) => { if (alive && j) setData(j); })
        .catch(() => {});
    load();
    const t = setInterval(load, intervalMs);
    return () => { alive = false; clearInterval(t); };
  }, [intervalMs]);
  return data;
}

/** Held index members (target weight above zero), anchor first. */
export function heldConstituents(data: LiveCip | null): LiveConstituent[] {
  return (data?.constituents ?? []).filter((c) => (c.target ?? 0) > 0 || (c.units ?? 0) > 0);
}

/** Screened-out candidates with the reason they are not held. */
export function screenedOutConstituents(data: LiveCip | null): LiveConstituent[] {
  return (data?.constituents ?? []).filter((c) => (c.target ?? 0) <= 0 && (c.units ?? 0) <= 0);
}

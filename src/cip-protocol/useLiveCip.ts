import { useEffect, useState } from "react";
import { readCipFeedCache } from "./useCipIndexFeed";
import { requestCipIndex } from './cip-feed-request';

/** One index member as published by /api/public/canton-index. */
export type LiveConstituent = {
  id?: string;
  marketCap?: number | null;
  volume?: number | null;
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

/** Shared live index reader: one definition, polled on an interval. Seeds from the cached feed so prices paint instantly on revisit. */
export function useLiveCip(intervalMs = 30_000) {
  const [data, setData] = useState<LiveCip | null>(() => {
    if (typeof window === "undefined") return null;
    const c = readCipFeedCache();
    return c?.payload ? ({ ...c.payload, currentLevel: c.level, generated: c.generated } as LiveCip) : null;
  });
  useEffect(() => {
    let alive = true;
    const load = () =>
      requestCipIndex()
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

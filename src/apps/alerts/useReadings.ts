import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { requestCipIndex } from "@/cip-protocol/cip-feed-request";
import type { Pulse } from "@/network/model";
import { WINDOW_HOURS, type Readings, type Story } from "./rules";

const EVERY = 60_000, PAGES = 4;
const get = async <T,>(url: string, signal: AbortSignal): Promise<T> => {
  const r = await fetch(url, { signal: AbortSignal.any([signal, AbortSignal.timeout(20_000)]) });
  if (!r.ok) throw new Error(String(r.status));
  return (await r.json()) as T;
};
type Page = { items: (Omit<Story, "published_at"> & { published_at: string | null; description: string | null; host: string | null })[]; next_page: number | null };

/** Reads the feed, prices and ledger for as long as the page is open, hidden or not: a notification is only useful if it can still arrive. */
export function useReadings(need: { stories: boolean; prices: boolean; ledger: boolean }): { readings: Readings; checking: boolean; check: () => void } {
  const poll = { refetchInterval: EVERY, refetchIntervalInBackground: true, refetchOnWindowFocus: false, staleTime: EVERY / 2, retry: 1, gcTime: 0 } as const;
  const held = useRef(new Map<string, Story>());
  const span = useRef(Infinity);
  const stories = useQuery({
    queryKey: ["alerts", "stories"], ...poll, enabled: need.stories,
    queryFn: async ({ signal }) => {
      const since = Date.now() - WINDOW_HOURS * 3_600_000, known = held.current;
      const overlaps = (items: Story[]) => known.size > 0 && items.some((i) => known.has(i.id));
      let from = Infinity, joined = false;
      const fresh: Story[] = [];
      for (let page: number | null = 1, i = 0; page && i < PAGES; i++) {
        const d: Page = await get<Page>(`/api/public/feed-items?limit=100&page=${page}`, signal);
        const items = d.items.filter((x) => x.published_at && x.title).map((x): Story => ({ id: x.id, title: x.title, description: x.description ?? "", host: x.host ?? "", published_at: x.published_at! }));
        joined ||= overlaps(items);
        fresh.push(...items);
        from = Math.min(from, ...items.map((x) => Date.parse(x.published_at)));
        if (from <= since || joined) break;
        page = d.next_page;
      }
      if (!joined) known.clear();
      for (const s of fresh) known.set(s.id, s);
      for (const [id, s] of known) if (Date.parse(s.published_at) < since) known.delete(id);
      span.current = joined ? Math.min(span.current, from) : from;
      return { items: [...known.values()].sort((a, b) => b.published_at.localeCompare(a.published_at)), at: Date.now(), from: Number.isFinite(span.current) ? span.current : Date.now() };
    },
  });
  const prices = useQuery({
    queryKey: ["alerts", "prices"], ...poll, enabled: need.prices,
    queryFn: async () => {
      const j = (await requestCipIndex()) as { generated?: string; liveError?: boolean; currentLevel?: number | null; constituents?: { symbol: string; price?: number | null }[] } | null;
      const at = Date.parse(j?.generated ?? "");
      if (!j || !Number.isFinite(at)) throw new Error("No prices");
      return { CC: j.constituents?.find((c) => c.symbol === "CC")?.price ?? null, CIPX: j.currentLevel ?? null, at, failed: !!j.liveError };
    },
  });
  const ledger = useQuery({
    queryKey: ["alerts", "ledger"], ...poll, enabled: need.ledger,
    queryFn: async ({ signal }) => {
      const p = await get<Pulse>("/api/public/network?part=pulse", signal), update = Date.parse(p.updates[0]?.at ?? ""), at = Date.parse(p.asOf.stats.at);
      if (!Number.isFinite(update) || !Number.isFinite(at)) throw new Error("No ledger time");
      return { update, at, failed: p.asOf.stats.stale };
    },
  });
  const list = [stories, prices, ledger];
  return {
    readings: {
      stories: stories.data ? { ...stories.data, failed: stories.isError } : null,
      prices: prices.data ? { ...prices.data, failed: prices.isError || prices.data.failed } : null,
      ledger: ledger.data ? { ...ledger.data, failed: ledger.isError || ledger.data.failed } : null,
    },
    checking: list.some((q) => q.isFetching),
    check: () => { if (need.stories) void stories.refetch(); if (need.prices) void prices.refetch(); if (need.ledger) void ledger.refetch(); },
  };
}

/** A small stored value that follows other tabs. Reads after mount, so the server and first render agree. */
export function useStored<T>(key: string, read: (raw: string | null) => T): [T | null, (next: T) => boolean] {
  const [value, setValue] = useState<T | null>(null), parse = useRef(read);
  useEffect(() => {
    const load = () => { try { setValue(parse.current(localStorage.getItem(key))); } catch { setValue(parse.current(null)); } };
    load();
    const on = (e: StorageEvent) => { if (e.key === key || e.key === null) load(); };
    window.addEventListener("storage", on);
    return () => window.removeEventListener("storage", on);
  }, [key]);
  return [value, (next) => { setValue(next); try { localStorage.setItem(key, JSON.stringify(next)); return true; } catch { return false; } }];
}

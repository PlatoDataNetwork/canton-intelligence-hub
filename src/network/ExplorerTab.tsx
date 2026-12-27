import { useEffect, useRef, useState } from "react";
import { EXPLORER_SCRIPT } from "@/lib/explorer-script";
import { Failed, Loading } from "./charts";
import { stampLabel } from "./model";
import type { ViewProps } from "./views";

/**
 * The Explorer tab shows the Explorer page itself: the same module (public/canton/explorer.js, window.CantonExplorer)
 * is rendered here in its embedded mode, so both always show the same data and any change to that page appears here.
 * The script is fetched only when this tab is opened.
 */
export type ExplorerApi = {
  render(o: { view: HTMLElement; esc: (v: unknown) => string; embedded?: boolean; indexHref?: string; loadIndex?: () => Promise<unknown>; onObserved?: (path: string, at: number, stale: boolean) => void }): void;
  destroy(only?: HTMLElement): void;
  isLive?(): boolean;
};
declare global { interface Window { CantonExplorer?: ExplorerApi } }

const esc = (v: unknown) => String(v ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const loadIndex = () => fetch("/api/public/canton-index", { signal: AbortSignal.timeout(10_000) }).then((r) => (r.ok ? r.json() : Promise.reject(new Error("Index unavailable"))));

let loading: Promise<ExplorerApi> | null = null;
export function loadExplorer(): Promise<ExplorerApi> {
  if (window.CantonExplorer) return Promise.resolve(window.CantonExplorer);
  loading ??= new Promise<ExplorerApi>((resolve, reject) => {
    const tag = document.createElement("script");
    tag.src = `/canton/${EXPLORER_SCRIPT}`; tag.async = true;
    tag.onload = () => (window.CantonExplorer ? resolve(window.CantonExplorer) : reject(new Error("Explorer did not start")));
    tag.onerror = () => { tag.remove(); reject(new Error("Explorer did not load")); };
    document.head.append(tag);
  }).catch((e: unknown) => { loading = null; throw e; });
  return loading;
}

export function ExplorerView({ core }: ViewProps) {
  const box = useRef<HTMLDivElement>(null), [state, setState] = useState<"loading" | "ready" | "failed">("loading"), [attempt, setAttempt] = useState(0), [read, setRead] = useState(0);
  useEffect(() => {
    const el = box.current; if (!el) return;
    let on = true, api: ExplorerApi | null = null;
    setState("loading"); setRead(0);
    loadExplorer().then((x) => {
      if (!on) return;
      api = x;
      x.render({ view: el, esc, embedded: true, indexHref: "/index", ...((window as { CantonIndex?: unknown }).CantonIndex ? {} : { loadIndex }), onObserved: (path, at) => { if (on && path === "stats") setRead(at); } });
      setState("ready");
    }).catch(() => { if (on) setState("failed"); });
    // Leaving the tab or the page stops the Explorer's timers, requests and listeners. It only stops the one mounted here.
    return () => { on = false; api?.destroy(el); };
  }, [attempt]);
  const head = Date.parse(core.asOf.stats.at), apart = read && Number.isFinite(head) ? Math.abs(head - read) : 0;
  return <section className="nx-explorer" aria-label="Explorer">
    {apart > 180_000 && <p className="nx-stale" role="status">The headline above was read at {stampLabel(core.asOf.stats.at)} and the Explorer totals below at {stampLabel(new Date(read).toISOString())}, so the two can differ until both refresh.</p>}
    {state === "loading" && <Loading label="Opening the Explorer" tall />}
    {state === "failed" && <Failed what="The Explorer" retry={() => setAttempt((n) => n + 1)} />}
    <div ref={box} className="nx-explorer-box" />
  </section>;
}

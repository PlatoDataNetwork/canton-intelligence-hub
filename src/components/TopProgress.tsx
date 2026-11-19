import { useEffect, useRef, useState } from "react";
import { useRouterState } from "@tanstack/react-router";

/** Thin progress bar pinned above the header; fills while routes or any [data-loading] placeholder are pending. */
export function TopProgress() {
  const routing = useRouterState({ select: (s) => s.status === "pending" || s.isLoading });
  const [domBusy, setDomBusy] = useState(false);
  useEffect(() => {
    const check = () => setDomBusy(!!document.querySelector("[data-loading]"));
    check();
    const mo = new MutationObserver(check);
    mo.observe(document.body, { childList: true, subtree: true });
    return () => mo.disconnect();
  }, []);
  const busy = routing || domBusy;

  const [pct, setPct] = useState(0);
  const [shown, setShown] = useState(false);
  const tick = useRef<number | null>(null);

  useEffect(() => {
    if (busy) {
      setShown(true);
      setPct((p) => (p > 8 ? p : 8));
      tick.current = window.setInterval(() => {
        setPct((p) => (p >= 92 ? 92 : Math.min(92, p + (92 - p) * 0.09 + 0.7)));
      }, 120);
      return () => {
        if (tick.current !== null) window.clearInterval(tick.current);
        tick.current = null;
      };
    }
    setPct(100);
    const t = window.setTimeout(() => {
      setShown(false);
      setPct(0);
    }, 420);
    return () => window.clearTimeout(t);
  }, [busy]);

  return (
    <div className={`top-progress${shown ? " on" : ""}`} role="progressbar" aria-hidden={!shown} aria-label="Loading" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
      <i style={{ width: `${pct}%` }} />
    </div>
  );
}

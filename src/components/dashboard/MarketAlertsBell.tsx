import { useEffect, useRef, useState } from "react";
import type { AlertStatus } from "@/research/market-monitor";

const POLL_MS = 60_000;
const SEEN_KEY = "ci-market-alerts-seen";

function readSeen(): Set<string> {
  try { return new Set(JSON.parse(localStorage.getItem(SEEN_KEY) ?? "[]") as string[]); } catch { return new Set(); }
}
function writeSeen(seen: Set<string>) {
  try { localStorage.setItem(SEEN_KEY, JSON.stringify([...seen].slice(-50))); } catch { /* storage unavailable */ }
}

/** Dashboard notification bell: polls active Canton Index market alerts and pops them up. */
export function MarketAlertsBell() {
  const [alerts, setAlerts] = useState<AlertStatus[]>([]);
  const [open, setOpen] = useState(false);
  const seenRef = useRef<Set<string>>(readSeen());
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let stop = false;
    const load = async () => {
      try {
        const res = await fetch("/api/public/market-alerts", { cache: "no-store" });
        if (!res.ok) return;
        const body = (await res.json()) as { alerts?: AlertStatus[] };
        const next = Array.isArray(body.alerts) ? body.alerts : [];
        if (stop) return;
        setAlerts(next);
        const fresh = next.filter((a) => !seenRef.current.has(a.rule));
        if (fresh.length > 0) {
          fresh.forEach((a) => seenRef.current.add(a.rule));
          writeSeen(seenRef.current);
          setOpen(true);
        }
      } catch { /* keep last known state */ }
    };
    load();
    const timer = setInterval(() => { if (document.visibilityState === "visible") load(); }, POLL_MS);
    return () => { stop = true; clearInterval(timer); };
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    const onClick = (e: MouseEvent) => { if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false); };
    window.addEventListener("keydown", onKey);
    window.addEventListener("mousedown", onClick);
    return () => { window.removeEventListener("keydown", onKey); window.removeEventListener("mousedown", onClick); };
  }, [open]);

  const worst = alerts.some((a) => a.severity === "critical") ? "critical" : alerts.length > 0 ? "warning" : null;

  return (
    <div className="ci-alerts" ref={rootRef}>
      <button
        type="button"
        className={`ci-alerts-bell${worst ? ` ${worst}` : ""}`}
        aria-label={alerts.length > 0 ? `${alerts.length} active market alert${alerts.length > 1 ? "s" : ""}` : "Market alerts: none active"}
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" /><path d="M13.7 21a2 2 0 0 1-3.4 0" />
        </svg>
        {alerts.length > 0 && <span className="ci-alerts-count">{alerts.length}</span>}
      </button>
      {open && (
        <div className="ci-alerts-pop" role="dialog" aria-label="Market alerts">
          <div className="ci-alerts-head">
            <b>Market alerts</b>
            <button type="button" aria-label="Close alerts" onClick={() => setOpen(false)}>×</button>
          </div>
          {alerts.length === 0 ? (
            <p className="ci-alerts-none">All clear — no active Canton Index alerts.</p>
          ) : (
            <ul>
              {alerts.map((a) => (
                <li key={a.rule} className={a.severity}>
                  <b>{a.title}</b>
                  <span>{a.detail}</span>
                  <time>{new Date(a.observedAt).toLocaleString("en-US", { timeZone: "America/New_York", month: "numeric", day: "numeric", hour: "numeric", minute: "2-digit" })} EST</time>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

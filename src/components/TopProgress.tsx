import { useEffect, useState } from "react";
import { useRouterState } from "@tanstack/react-router";

/** Thin lime bar pinned above the header; shows while routes or any [data-loading] placeholder are pending. */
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
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (busy) { setShown(true); return; }
    const t = setTimeout(() => setShown(false), 350);
    return () => clearTimeout(t);
  }, [busy]);
  return (
    <div className={`top-progress${shown ? " on" : ""}${busy ? "" : " done"}`} role="progressbar" aria-hidden={!shown} aria-label="Loading">
      <i />
    </div>
  );
}

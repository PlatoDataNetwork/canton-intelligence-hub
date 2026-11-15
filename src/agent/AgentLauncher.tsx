import { useEffect, useRef, useState } from "react";
import { useRouterState } from "@tanstack/react-router";
import { Maximize2, Minimize2, X } from "lucide-react";
import { Button } from "@/components/ui/button";

import { AgentChat } from "./AgentChat";
import type { Focus } from "./useAgent";
import "./agent.css";

// The filings assistant's panel, opened from the header's "Agent" button (any [data-ow-agent] element). On /ask
// the page is the chat, so the button focuses its question box instead. Not shown on the admin and unlock pages.

const HIDDEN = /^\/__none__$/;

export function AgentLauncher() {
  const path = useRouterState({ select: (state) => state.location.pathname });
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [focus, setFocus] = useState<Focus | null>(null);
  // Closing returns focus to whatever opened the panel (falls back to a visible launcher).
  const opener = useRef<HTMLElement | null>(null);
  const returnFocus = () => requestAnimationFrame(() => {
    const el = opener.current;
    if (el?.isConnected && el.offsetParent !== null) return el.focus();
    [...document.querySelectorAll<HTMLElement>("[data-ow-agent]")].find((b) => b.offsetParent !== null)?.focus();
  });
  const visible = open && !HIDDEN.test(path);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const btn = e.target instanceof Element ? e.target.closest("[data-ow-agent]") : null;
      if (!btn) return;
      if (/^\/ask(\/|$)/.test(window.location.pathname)) {
        document.querySelector<HTMLTextAreaElement>(".owa-page textarea")?.focus();
        return;
      }
      setOpen((o) => !o);
    };
    // the dashboard frame's registry "Analyse" button: open the Agent focused on that project
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== window.location.origin || e.data?.type !== "ci:analyse" || !e.data.project?.id) return;
      setFocus(e.data.project as Focus);
      setOpen(true);
    };
    document.addEventListener("click", onClick);
    window.addEventListener("message", onMessage);
    return () => {
      document.removeEventListener("click", onClick);
      window.removeEventListener("message", onMessage);
    };
  }, []);

  useEffect(() => {
    document
      .querySelectorAll("[data-ow-agent]")
      .forEach((b) => b.setAttribute("aria-expanded", String(visible)));
    document.body.classList.toggle("owa-docked", visible && !expanded);
    document.body.classList.toggle("owa-expanded", visible && expanded);
    if (!visible) return;
    const prev = document.activeElement;
    if (prev instanceof HTMLElement && !prev.closest(".owa-panel")) opener.current = prev;
    document.querySelector<HTMLTextAreaElement>(".owa-panel textarea")?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); returnFocus(); } };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.classList.remove("owa-docked", "owa-expanded");
    };
  }, [visible, expanded, path]);

  if (!visible) return null;
  return (
    <div className={`owa${expanded ? " owa-wide" : ""}`}>
      <section className="owa-panel" role="dialog" aria-label="Agent">
        <header>
          <div>
            <b>Agent</b>
            <span>Canton data and the live web, cited</span>
          </div>
          <Button type="button" variant="ghost" size="icon" onClick={() => setExpanded((value) => !value)} aria-label={expanded ? "Restore Agent sidebar" : "Expand Agent"} title={expanded ? "Restore sidebar" : "Expand Agent"}>
            {expanded ? <Minimize2 /> : <Maximize2 />}
          </Button>
          <Button type="button" variant="ghost" size="icon" onClick={() => { setOpen(false); setExpanded(false); returnFocus(); }} aria-label="Close Agent" title="Close Agent">
            <X />
          </Button>
        </header>
        <AgentChat compact focus={focus} onClearFocus={() => setFocus(null)} />
      </section>
    </div>
  );
}

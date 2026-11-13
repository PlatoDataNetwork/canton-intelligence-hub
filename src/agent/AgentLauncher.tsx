import { useEffect, useState } from "react";
import { useRouterState } from "@tanstack/react-router";
import { Maximize2, Minimize2, X } from "lucide-react";
import { Button } from "@/components/ui/button";

import { AgentChat } from "./AgentChat";
import "./agent.css";

// The filings assistant's panel, opened from the header's "Agent" button (any [data-ow-agent] element). On /ask
// the page is the chat, so the button focuses its question box instead. Not shown on the admin and unlock pages.

const HIDDEN = /^\/__none__$/;

export function AgentLauncher() {
  const path = useRouterState({ select: (state) => state.location.pathname });
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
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
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  useEffect(() => {
    document
      .querySelectorAll("[data-ow-agent]")
      .forEach((b) => b.setAttribute("aria-expanded", String(visible)));
    document.body.classList.toggle("owa-docked", visible && !expanded);
    document.body.classList.toggle("owa-expanded", visible && expanded);
    if (!visible) return;
    document.querySelector<HTMLTextAreaElement>(".owa-panel textarea")?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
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
          <Button type="button" variant="ghost" size="icon" onClick={() => { setOpen(false); setExpanded(false); document.querySelector<HTMLElement>("[data-ow-agent]")?.focus(); }} aria-label="Close Agent" title="Close Agent">
            <X />
          </Button>
        </header>
        <AgentChat compact />
      </section>
    </div>
  );
}

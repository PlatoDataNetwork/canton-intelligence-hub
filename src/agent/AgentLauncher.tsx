import { useEffect, useState } from "react";
import { useRouterState } from "@tanstack/react-router";
import { Maximize2, Minimize2, X } from "lucide-react";
import { Button } from "@/components/ui/button";

import { AgentChat } from "./AgentChat";
import type { Focus } from "./useAgent";
import { useNetworkBridge } from "@/network/agent-bridge";
import "./agent.css";

// The filings assistant's panel, opened from the header's "Agent" button (any [data-ow-agent] element). On /ask
// the page is the chat, so the button focuses its question box instead. Not shown on the admin and unlock pages.

const HIDDEN = /^\/__none__$/;

export function AgentLauncher() {
  const path = useRouterState({ select: (state) => state.location.pathname });
  const onNetwork = !!useNetworkBridge();
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [panelTop, setPanelTop] = useState(0);
  const [focus, setFocus] = useState<Focus | null>(null);
  const [prompt, setPrompt] = useState<{ id: number; text: string } | null>(null);
  const visible = open && !HIDDEN.test(path);

  useEffect(() => {
    setOpen(path === "/network");
    setExpanded(false);
  }, [path]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const btn = e.target instanceof Element ? e.target.closest("[data-ow-agent]") : null;
      if (!btn) return;
      if (/^\/(ask|app\/analyst)(\/|$)/.test(window.location.pathname)) {
        document.querySelector<HTMLTextAreaElement>(".owa-page textarea, .ana-page textarea")?.focus();
        return;
      }
      setOpen((o) => !o);
    };
    // the dashboard frame's registry "Analyse" button: open the Agent focused on that project
    const onMessage = (e: MessageEvent) => {
      // pages (e.g. the Wiki) can open the panel with a ready question
      if (e.origin === window.location.origin && e.data?.type === "ci:ask" && typeof e.data.question === "string") {
        setPrompt({ id: Date.now(), text: e.data.question.slice(0, 2000) });
        setOpen(true);
        return;
      }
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
    document.querySelector<HTMLTextAreaElement>(".owa-panel textarea")?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.classList.remove("owa-docked", "owa-expanded");
    };
  }, [visible, expanded, path]);

  useEffect(() => {
    if (!visible) return;
    const bars = [...document.querySelectorAll<HTMLElement>(".partner-bar, .site-nav, .ci-tape")];
    const measure = () => setPanelTop(Math.ceil(Math.max(0, ...bars.map((bar) =>
      bar.getClientRects().length ? bar.getBoundingClientRect().bottom : 0,
    ))));
    measure();
    const observer = new ResizeObserver(measure);
    bars.forEach((bar) => observer.observe(bar));
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
    };
  }, [visible, expanded, path]);

  if (!visible) return null;
  return (
    <div className={`owa${expanded ? " owa-wide" : ""}`} style={{ top: panelTop }}>
      <section className="owa-panel" role="dialog" aria-label="Agent">
        <header>
          <div>
            <b>Signals Agent</b>
            <span>{onNetwork ? "Live Canton network data, cited" : "Canton data and the live web, cited"}</span>
          </div>
          <Button type="button" variant="ghost" size="icon" onClick={() => setExpanded((value) => !value)} aria-label={expanded ? "Restore Agent sidebar" : "Expand Agent"} title={expanded ? "Restore sidebar" : "Expand Agent"}>
            {expanded ? <Minimize2 /> : <Maximize2 />}
          </Button>
          <Button type="button" variant="ghost" size="icon" onClick={() => { setOpen(false); setExpanded(false); document.querySelector<HTMLElement>("[data-ow-agent]")?.focus(); }} aria-label="Close Agent" title="Close Agent">
            <X />
          </Button>
        </header>
        <AgentChat compact focus={focus} onClearFocus={() => setFocus(null)} prompt={prompt} />
      </section>
    </div>
  );
}

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { WebResults } from "@/components/dashboard/ResearchWebResults";
import type { BriefingRow } from "./build";
import { initials, searchQuestion } from "./browse";

export const INDEX = "/infiniti/signals/research/briefing" as const, ONE = "/infiniti/signals/research/briefing/$company" as const;

export function useMedia(query: string) {
  const [on, setOn] = useState(false);
  useEffect(() => { const m = window.matchMedia(query), read = () => setOn(m.matches); read(); m.addEventListener("change", read); return () => m.removeEventListener("change", read); }, [query]);
  return on;
}

/** The company's logo on a neutral tile, or its initials when there is none or it fails to load. */
export function Logo({ src, name, eager = false }: { src: string | null; name: string; eager?: boolean }) {
  const [failed, setFailed] = useState(false), img = useRef<HTMLImageElement>(null);
  // An image can fail before the page is interactive, when no error handler is attached yet.
  useEffect(() => { const el = img.current; if (el?.complete && !el.naturalWidth) setFailed(true); }, [src]);
  return <span className="bf-logo" aria-hidden="true">{src && !failed ? <img ref={img} src={src} alt="" loading={eager ? "eager" : "lazy"} decoding="async" referrerPolicy="no-referrer" onError={() => setFailed(true)} /> : initials(name)}</span>;
}

/** The one web search a briefing makes. The index rail and the full page ask the same thing, so one visit pays for it once. */
export function CompanyWebResults({ name, onClose, closeHref }: { name: string; onClose?: () => void; closeHref?: string }) {
  return <WebResults question={searchQuestion(name)} label={name} freshness="year" delayMs={250} emptyText="No web results were found for this company in the past year."
    {...(onClose ? { onClose, closeLabel: "Close company panel" } : {})} {...(closeHref ? { closeHref, closeLabel: "Close and return to all briefings" } : {})} />;
}

const FOCUSABLE = 'a[href],button:not([disabled]),input,select,[tabindex]:not([tabindex="-1"])';

/** The panel a card opens: who the company is, then what the web says about it on Canton. A dialog on narrow screens, a column beside the grid on wide ones. */
export function CompanyRail({ row, modal, prev, next, onGo, onClose }: { row: BriefingRow; modal: boolean; prev: BriefingRow | null; next: BriefingRow | null; onGo: (slug: string) => void; onClose: () => void }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => { if (modal) ref.current?.querySelector<HTMLElement>(".research-web-close")?.focus({ preventScroll: true }); }, [modal]);
  const trap = (e: KeyboardEvent) => {
    if (!modal || e.key !== "Tab" || !ref.current) return;
    const all = [...ref.current.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.offsetParent !== null), first = all[0], last = all.at(-1);
    if (!first || !last) return;
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  };
  return <aside ref={ref} className="bfx-rail" data-no-print="" aria-label={`${row.name}: company panel`} onKeyDown={trap} {...(modal ? { role: "dialog", "aria-modal": true } : {})}>
    <header className="bfx-rail-head">
      <div className="bfx-who"><Logo src={row.logo} name={row.name} eager /><div><h2>{row.name}</h2><p>{row.category}</p></div></div>
      {row.line && <p className="bfx-rail-line">{row.line}</p>}
      <div className="bfx-rail-actions">
        <Link className="bf-btn main" to={ONE} params={{ company: row.slug }} preload={false}>Open full briefing</Link>
        {row.website && <a className="bf-btn" href={row.website} target="_blank" rel="noopener noreferrer">Company website</a>}
        <span className="bfx-step">
          <button type="button" className="bf-btn" aria-label="Previous company" title={prev?.name ?? ""} disabled={!prev} onClick={() => prev && onGo(prev.slug)}><ChevronLeft size={16} aria-hidden="true" /></button>
          <button type="button" className="bf-btn" aria-label="Next company" title={next?.name ?? ""} disabled={!next} onClick={() => next && onGo(next.slug)}><ChevronRight size={16} aria-hidden="true" /></button>
        </span>
      </div>
    </header>
    <CompanyWebResults key={row.slug} name={row.name} onClose={onClose} />
  </aside>;
}

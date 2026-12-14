import { useEffect, useRef, type ReactNode } from "react";

/** Fired once a React page header has hydrated, so the Terminal pin button may attach to it. */
export const PAGE_HEAD_READY = "page-head-ready";

/**
 * The one page header used across the site and the Terminal (the `/api` standard):
 * eyebrow in the theme accent → two-line h1 (primary line, then grey secondary line) → lede.
 * Colours come only from theme tokens (`--s-accent` / `--brand-y`, `--page-heading-*`),
 * so a rebranded copy of this codebase picks up its own colours without edits here.
 * The legacy static app renders the same markup through `pageHead()` in public/canton/app.js.
 */
export function PageHeader({ eyebrow, primary, secondary, lede, children, className = "", as: Tag = "section" }: {
  eyebrow: ReactNode;
  primary: ReactNode;
  secondary?: ReactNode;
  lede?: ReactNode;
  /** Extra controls under the lede (filters, guides, meta lines). */
  children?: ReactNode;
  className?: string;
  as?: "section" | "header" | "div";
}) {
  // The pin watcher must not touch this header before hydration finishes; effects run only after it.
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current as (HTMLElement & { pinReady?: boolean }) | null;
    if (!el) return;
    el.pinReady = true;
    window.dispatchEvent(new Event(PAGE_HEAD_READY));
  }, []);
  return (
    <Tag ref={ref as never} data-react-head="" className={`site-page-head ${className}`.trim()}>
      <div className="site-eyebrow">{eyebrow}</div>
      <h1 className="site-h1 text-left">
        <span className="page-heading-primary">{primary}</span>
        {secondary ? <><br /><span className="page-heading-secondary">{secondary}</span></> : null}
      </h1>
      {lede ? <p className="site-page-lede">{lede}</p> : null}
      {children}
    </Tag>
  );
}

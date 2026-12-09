import type { ReactNode } from "react";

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
  return (
    <Tag className={`site-page-head ${className}`.trim()}>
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

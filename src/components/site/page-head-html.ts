/**
 * HTML-string twin of <PageHeader> for the legacy static dashboard scripts in public/canton/.
 * Importing this module installs `window.CantonPageHead`, which those scripts call; values are
 * escaped here unless passed through `raw` (already-escaped markup such as links or counts).
 */
type Part = string | { raw: string } | null | undefined;
export type PageHeadOpts = { eyebrow: Part; primary: Part; secondary?: Part; lede?: Part; extra?: string; tag?: "section" | "header" | "div" };

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const html = (p: Part) => (p == null ? "" : typeof p === "string" ? esc(p) : p.raw);

export function pageHeadHtml({ eyebrow, primary, secondary, lede, extra = "", tag = "header" }: PageHeadOpts): string {
  const second = secondary ? `<br /><span class="page-heading-secondary">${html(secondary)}</span>` : "";
  const para = lede ? `<p class="site-page-lede">${html(lede)}</p>` : "";
  return `<${tag} class="site-page-head page-head-inset"><div class="site-eyebrow">${html(eyebrow)}</div>`
    + `<h1 class="site-h1 text-left"><span class="page-heading-primary">${html(primary)}</span>${second}</h1>${para}${extra}</${tag}>`;
}

declare global { interface Window { CantonPageHead?: typeof pageHeadHtml } }

/**
 * Installs the global the legacy static scripts call. Call this from a module whose
 * bindings are actually used: package.json sets "sideEffects": false, so a bare
 * `import "..."` taken for this module's startup side effect is dropped from production builds.
 */
export function installPageHeadHtml(): void {
  if (typeof window !== "undefined") window.CantonPageHead = pageHeadHtml;
}

installPageHeadHtml();

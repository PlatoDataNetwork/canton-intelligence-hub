import { isPagePinned, togglePinnedPage, PINS_CHANGED } from "@/lib/topbar-pins";
import { PAGE_HEAD_READY } from "@/components/site/PageHeader";
import { NAV_GROUPS, NAV_ICONS } from "./nav";

/**
 * "Pin to topbar" on every Terminal page. React pages (PageHeader) and the static dashboard
 * (pageHead() in public/canton/app.js) both draw `.site-page-head`, so one watcher adds the button
 * to whichever header the open page shows. Pinned pages appear as icons in the top bar (PartnerBar).
 */
export const PIN_ICON_PATHS =
  '<path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/>';

const navKey = (path: string) => { const k = path.replace(/^\/+|\/+$/g, ""); return k === "overview" ? "" : k; };
const NAV_LABELS = new Map(NAV_GROUPS.flatMap(([, items]) => items));

/** Menu icon for a pinned page, or a pin when the page has none. */
export function pinIconFor(path: string): string {
  const k = navKey(path.split(/[?#]/)[0] ?? "");
  return NAV_ICONS[k] ?? NAV_ICONS[k.split("/")[0] ?? ""] ?? PIN_ICON_PATHS;
}

function labelFor(path: string, head: HTMLElement): string {
  const nav = NAV_LABELS.get(navKey(path));
  if (nav) return nav;
  const text = (head.querySelector(".page-heading-primary")?.textContent || head.querySelector("h1")?.textContent || "").trim().replace(/\.$/, "");
  return text.slice(0, 40) || "Page";
}

/**
 * The header to pin from: the shared `.site-page-head`; otherwise the page's first visible h1
 * (pages the static dashboard script draws, and custom headers such as the feed and calendar).
 * There the button floats at the top right of the title's block without restyling it.
 * Profiles and articles, whose eyebrow is a breadcrumb link, are left alone.
 */
const OUTSIDE = ".partner-bar, nav, aside, .sr-only, dialog, [role=dialog]";
function findHead(root: HTMLElement): { head: HTMLElement; anchor: Element; legacy: boolean } | null {
  const shared = [...root.querySelectorAll<HTMLElement>(".site-page-head")].find((h) => !h.closest(OUTSIDE) && h.getClientRects().length);
  if (shared) return { head: shared, anchor: shared, legacy: false };
  const h1 = [...root.querySelectorAll<HTMLElement>("h1")].find((h) => !h.closest(OUTSIDE) && h.getBoundingClientRect().height > 0);
  if (!h1?.parentElement) return null;
  const eyebrow = h1.previousElementSibling;
  if (eyebrow?.classList.contains("eyebrow") && eyebrow.querySelector("a")) return null;
  return { head: h1.parentElement, anchor: eyebrow?.classList.contains("eyebrow") ? eyebrow : h1, legacy: true };
}

function upgrade(root: HTMLElement) {
  // Fast path: the open page's header already has its button (the watcher sees every ticker update).
  // Look at every button, not the first: a page with tabs keeps hidden tabs' headers (and buttons) in the DOM.
  const all = [...root.querySelectorAll<HTMLElement & { repaint?: () => void }>("[data-pin-actions]")];
  const current = all.find((a) => a.parentElement?.getClientRects().length);
  if (current) { current.repaint?.(); return; }
  const found = findHead(root);
  if (!found) return;
  const { head, anchor, legacy } = found;
  // A React header must not change before React hydrates it, or hydration fails (React error 418).
  // PageHeader marks itself ready after hydration and fires PAGE_HEAD_READY, which runs this again.
  if (head.hasAttribute("data-react-head") && !(head as HTMLElement & { pinReady?: boolean }).pinReady) return;
  const existing = head.querySelector<HTMLElement & { repaint?: () => void }>(":scope > .page-head-actions[data-pin-actions]")
    ?? head.parentElement?.querySelector<HTMLElement & { repaint?: () => void }>(":scope > .page-head-actions[data-pin-actions]");
  if (existing) { if (!legacy) head.classList.add("has-actions"); existing.repaint?.(); return; }
  const here = () => window.location.pathname.replace(/\/$/, "") || "/";
  const actions: HTMLDivElement & { repaint?: () => void } = document.createElement("div");
  actions.className = "page-head-actions";
  actions.dataset["pinActions"] = "";
  const btn = document.createElement("button");
  btn.type = "button";
  const paint = () => {
    if (!btn.isConnected && btn.dataset["painted"]) { window.removeEventListener(PINS_CHANGED, paint); window.removeEventListener("storage", paint); return; }
    btn.dataset["painted"] = "";
    const on = isPagePinned(here());
    btn.className = `page-pin-btn${on ? " is-pinned" : ""}`;
    btn.setAttribute("aria-pressed", String(on));
    btn.title = on ? "Unpin from topbar" : "Pin to topbar";
    btn.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PIN_ICON_PATHS}</svg><span>${on ? "Unpin" : "Pin to topbar"}</span>`;
  };
  paint();
  actions.repaint = paint;
  btn.addEventListener("click", () => {
    const path = here();
    const res = togglePinnedPage(path, labelFor(path, head));
    actions.querySelector(".page-pin-msg")?.remove();
    if (res.full) {
      const msg = document.createElement("span");
      msg.className = "page-pin-msg";
      msg.setAttribute("role", "status");
      msg.textContent = "No space left in topbar";
      actions.append(msg);
      window.setTimeout(() => msg.remove(), 3500);
    }
  });
  window.addEventListener(PINS_CHANGED, paint);
  window.addEventListener("storage", paint);
  actions.append(btn);
  // Project pages (registry profiles): the header already has a row of buttons on the right
  // (Visit website, Export research…); the pin goes first in that row, the same size as them.
  const companyActions = head.closest(".company-head")?.querySelector<HTMLElement>(":scope > .company-actions");
  if (legacy && companyActions) {
    actions.classList.add("page-pin-inline");
    companyActions.prepend(actions);
  }
  else if (legacy) {
    const flex = /flex|grid/.test(getComputedStyle(head).display);
    actions.classList.add(flex ? "page-pin-end" : "page-pin-float");
    if (flex) head.append(actions); else anchor.before(actions);
  }
  else {
    // A heading that shares a flex row with the page's own controls (validators, roadmap, deck…):
    // those sit at the bottom right, so the pin takes the row's top-right corner, level with the eyebrow.
    const row = head.parentElement;
    const shared = row && row.children.length > 1 && /flex/.test(getComputedStyle(row).display) && getComputedStyle(row).flexDirection.startsWith("row");
    if (row && shared) {
      row.classList.add("pin-row");
      actions.classList.add("page-pin-corner");
      row.append(actions);
      const feedActions = row.querySelector<HTMLElement>(":scope > .feed-head-actions");
      if (feedActions) {
        // The feed's live/refresh controls already own the top-right corner; stack the pin below them.
        const a = feedActions.getBoundingClientRect();
        actions.style.top = `${Math.max(0, Math.round(a.bottom - row.getBoundingClientRect().top + 10))}px`;
      } else {
        const eyebrow = head.querySelector(".site-eyebrow") ?? head;
        const e = eyebrow.getBoundingClientRect();
        actions.style.top = `${Math.max(0, Math.round(e.top - row.getBoundingClientRect().top - (34 - Math.min(e.height, 34)) / 2))}px`;
      }
    } else { head.append(actions); head.classList.add("has-actions"); }
  }
}

/** Keep a pin button on the open page's header as pages change. Returns the cleanup. */
export function watchPagePins(root: HTMLElement): () => void {
  // Some Terminal pages (e.g. Media) render beside the dashboard wrapper, so the watcher reads the
  // whole page; AppShell only mounts it while the dashboard is open.
  let queued = false;
  const run = () => { queued = false; upgrade(root); };
  const observer = new MutationObserver(() => { if (!queued) { queued = true; requestAnimationFrame(run); } });
  observer.observe(root, { childList: true, subtree: true });
  window.addEventListener(PAGE_HEAD_READY, run);
  run();
  return () => { observer.disconnect(); window.removeEventListener(PAGE_HEAD_READY, run); };
}

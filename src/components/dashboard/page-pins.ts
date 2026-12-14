import { isPagePinned, togglePinnedPage, PINS_CHANGED } from "@/lib/topbar-pins";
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

function upgrade(root: HTMLElement) {
  const head = root.querySelector<HTMLElement>(".site-page-head");
  if (!head) return;
  const existing = head.querySelector<HTMLElement & { repaint?: () => void }>(":scope > .page-head-actions[data-pin-actions]");
  if (existing) { head.classList.add("has-actions"); existing.repaint?.(); return; }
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
  head.append(actions);
  head.classList.add("has-actions");
}

/** Keep a pin button on the open page's header as pages change. Returns the cleanup. */
export function watchPagePins(root: HTMLElement): () => void {
  let queued = false;
  const run = () => { queued = false; upgrade(root); };
  const observer = new MutationObserver(() => { if (!queued) { queued = true; requestAnimationFrame(run); } });
  observer.observe(root, { childList: true, subtree: true });
  run();
  return () => observer.disconnect();
}

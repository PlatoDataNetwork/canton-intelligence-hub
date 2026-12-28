/** Pages the reader pinned to the top bar. Kept in the browser, per device. */
export type PinnedPage = { path: string; label: string };

export const PIN_STORAGE_KEY = "ci-pinned-pages";
export const PINS_CHANGED = "ci:pins-changed";

/** Pages that left the public site; an old pin to one is no longer shown. */
const MOVED_TO_ADMIN = /^\/(?:analytics|x-data|network\/analytics|seo)(?:\/|$)/;

export function readPinnedPages(): PinnedPage[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(PIN_STORAGE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed)
      ? parsed.filter((p): p is PinnedPage => Boolean(p && typeof p.path === "string" && typeof p.label === "string") && !MOVED_TO_ADMIN.test(p.path))
      : [];
  } catch {
    return [];
  }
}

export function isPagePinned(path: string): boolean {
  return readPinnedPages().some((p) => p.path === path);
}

/** True while the top bar still has room for one more icon: its flexible spacer is at least 56px wide. */
export function hasTopbarPinSpace(): boolean {
  if (typeof document === "undefined") return true;
  const spacer = document.querySelector(".partner-bar .pb-spacer");
  if (!spacer) return true;
  return spacer.getBoundingClientRect().width >= 56;
}

export function togglePinnedPage(path: string, label: string): { pinned: boolean; full: boolean } {
  const list = readPinnedPages();
  const idx = list.findIndex((p) => p.path === path);
  const pinned = idx === -1;
  if (pinned && !hasTopbarPinSpace()) return { pinned: false, full: true };
  if (pinned) list.push({ path, label });
  else list.splice(idx, 1);
  try {
    localStorage.setItem(PIN_STORAGE_KEY, JSON.stringify(list));
  } catch {
    /* storage unavailable */
  }
  if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent(PINS_CHANGED));
  return { pinned, full: false };
}

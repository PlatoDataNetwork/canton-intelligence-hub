import { useSyncExternalStore } from "react";

/** The visitor's own API key, kept in this browser only (localStorage) so the playground works on return visits. */
const STORAGE = "cs_api_key";
const subs = new Set<() => void>();

export function getSavedKey(): string | null {
  if (typeof window === "undefined") return null;
  try { return localStorage.getItem(STORAGE); } catch { return null; }
}
export function saveKey(key: string | null) {
  try { if (key) localStorage.setItem(STORAGE, key); else localStorage.removeItem(STORAGE); } catch { /* storage blocked */ }
  subs.forEach((f) => f());
}
export function isValidKey(k: string) { return /^csk_[A-Za-z0-9_-]{20,}$/.test(k.trim()); }
export function maskKey(k: string) { return k.slice(0, 8) + "•".repeat(12) + k.slice(-4); }

export function useSavedKey(): string | null {
  return useSyncExternalStore(
    (f) => { subs.add(f); const s = (e: StorageEvent) => e.key === STORAGE && f(); window.addEventListener("storage", s); return () => { subs.delete(f); window.removeEventListener("storage", s); }; },
    getSavedKey,
    () => null,
  );
}

// @ts-nocheck — imported SIP code, kept close to the source project.
// Persisted list of default header app paths the user has chosen to hide
// (i.e. "unpinned" from the built-in header icons). Same storage pattern as
// usePinnedApps so behaviour is symmetrical.
import { useCallback, useEffect, useState } from "react";

const KEY = "sip:hidden-default-header-apps";
const EVT = "sip:hidden-default-header-apps-change";

function read(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}

function write(next: string[]) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent(EVT));
  } catch {
    /* ignore */
  }
}

export function useHiddenDefaults() {
  const [hidden, setHidden] = useState<string[]>(() => read());

  useEffect(() => {
    const sync = () => setHidden(read());
    window.addEventListener(EVT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(EVT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const isHidden = useCallback((path: string) => hidden.includes(path), [hidden]);
  const hide = useCallback((path: string) => {
    const cur = read();
    if (!cur.includes(path)) write([...cur, path]);
  }, []);
  const show = useCallback((path: string) => {
    write(read().filter((p) => p !== path));
  }, []);
  const toggle = useCallback((path: string) => {
    const cur = read();
    write(cur.includes(path) ? cur.filter((p) => p !== path) : [...cur, path]);
  }, []);

  return { hidden, isHidden, hide, show, toggle };
}

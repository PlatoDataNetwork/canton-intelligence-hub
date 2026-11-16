// @ts-nocheck — imported SIP code, kept close to the source project.
// Persisted list of app paths the user has pinned to the top Navbar.
// Stored in localStorage; sync across components via a custom window event.
import { useCallback, useEffect, useState } from "react";

const KEY = "sip:pinned-header-apps";
const EVT = "sip:pinned-header-apps-change";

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

export function usePinnedApps() {
  const [pinned, setPinned] = useState<string[]>(() => read());

  useEffect(() => {
    const sync = () => setPinned(read());
    window.addEventListener(EVT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(EVT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const isPinned = useCallback(
    (path: string) => pinned.includes(path),
    [pinned],
  );

  const pin = useCallback((path: string) => {
    const cur = read();
    if (cur.includes(path)) return;
    write([...cur, path]);
  }, []);

  const unpin = useCallback((path: string) => {
    write(read().filter((p) => p !== path));
  }, []);

  const toggle = useCallback((path: string) => {
    const cur = read();
    write(cur.includes(path) ? cur.filter((p) => p !== path) : [...cur, path]);
  }, []);

  return { pinned, isPinned, pin, unpin, toggle };
}

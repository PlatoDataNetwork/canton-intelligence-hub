import "@testing-library/jest-dom/vitest";
import { afterEach, beforeEach, vi } from "vitest";

// Tests never reach a real database. A dashboard whose repo tracks a .env (Lovable commits one; COPR and
// QUCY do) would otherwise open a live realtime channel in every render test. A test that needs Cloud
// stubs the client and sets its own env after this.
beforeEach(() => {
  vi.stubEnv("VITE_SUPABASE_URL", "");
  vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", "");
});
// The dashboard remembers the chosen campaign and view; a test that switches them must not hand that
// choice to the next test (the report tests opened on the wrong campaign after one switched it).
afterEach(() => {
  if (typeof localStorage !== "undefined") localStorage.clear();
});

// Browser stubs for jsdom tests; a test that runs in the node environment (http-status) has no window.
if (typeof window !== "undefined") {
  Object.defineProperty(window, "scrollTo", {
    writable: true,
    value: () => {},
  });

  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => {},
    }),
  });

  // Node 26+ defines its own global localStorage, which is undefined unless --localstorage-file is set, and it
  // shadows jsdom's. Give the tests a working in-memory Storage when that happens.
  if (typeof globalThis.localStorage?.clear !== "function") {
    const mem = new Map<string, string>();
    const storage: Storage = {
      get length() {
        return mem.size;
      },
      clear: () => mem.clear(),
      getItem: (k) => mem.get(k) ?? null,
      key: (i) => [...mem.keys()][i] ?? null,
      removeItem: (k) => void mem.delete(k),
      setItem: (k, v) => void mem.set(k, String(v)),
    };
    Object.defineProperty(globalThis, "localStorage", { value: storage, configurable: true });
    Object.defineProperty(window, "localStorage", { value: storage, configurable: true });
  }
}

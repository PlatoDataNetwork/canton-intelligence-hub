import { useEffect, useState } from "react";
import { readSaved, writeSaved, type Saved } from "./programs";
export function useSaved() {
  const [saved, setSaved] = useState<Saved>({});
  useEffect(() => { const f = () => setSaved(readSaved()); f(); window.addEventListener("rewards-watchlist", f); return () => window.removeEventListener("rewards-watchlist", f); }, []);
  const set = (id: string, v: Saved[string] | null) => { const n = { ...readSaved() }; if (v) n[id] = v; else delete n[id]; writeSaved(n); };
  return [saved, set] as const;
}

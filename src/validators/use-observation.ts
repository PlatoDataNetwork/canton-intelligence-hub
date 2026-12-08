import { useEffect, useState } from 'react';
/** Supplemental refresh never gates the dated first paint. */
export function useObservation<T>(path: string, seed: T, capturedAt: string) {
  const [data, setData] = useState(seed);
  const [at, setAt] = useState(capturedAt);
  const [stale, setStale] = useState(true);
  useEffect(() => {
    const controller = new AbortController();
    const refresh = async () => {
      try {
        const r = await fetch(`/api/public/explorer?p=${path}`, { signal: AbortSignal.any([controller.signal, AbortSignal.timeout(12000)]) });
        if (!r.ok) { setStale(true); return; }
        const next = await r.json() as T;
        if (controller.signal.aborted) return;
        setData(next); setStale(r.headers.get('X-Stale') === '1');
        const date = r.headers.get('X-Observed-At'); if (date) setAt(date);
      } catch { if (!controller.signal.aborted) setStale(true); }
    };
    void refresh(); const timer = setInterval(() => { void refresh(); }, 300000);
    return () => { controller.abort(); clearInterval(timer); };
  }, [path]);
  return { data, at, stale };
}
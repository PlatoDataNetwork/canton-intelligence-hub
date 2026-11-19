import { useEffect, useRef, useState } from "react";

/**
 * Display-only motion between real refreshes: a small mean-reverting random walk
 * around the last real index level. Every real refresh snaps it back to the true value.
 */
export function useSimulatedLevel(real: number | null, stepMs = 900) {
  const [level, setLevel] = useState<number | null>(real);
  const cur = useRef<number | null>(real);
  useEffect(() => { cur.current = real; setLevel(real); }, [real]);
  useEffect(() => {
    if (real == null) return;
    const t = setInterval(() => {
      const c = cur.current ?? real;
      const noise = (Math.random() - 0.5) * real * 0.00008; // about ±0.04 points at 1,000
      const pull = (real - c) * 0.25;                       // stay close to the real level
      const next = c + noise + pull;
      cur.current = next; setLevel(next);
    }, stepMs);
    return () => clearInterval(t);
  }, [real, stepMs]);
  return level;
}

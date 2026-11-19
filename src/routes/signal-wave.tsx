// @ts-nocheck -- typed-array indexing in a tight canvas loop
import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef } from "react";

export const Route = createFileRoute("/signal-wave")({
  head: () => ({
    meta: [
      { title: "Signal Wave — Canton Open Intelligence" },
      { name: "description", content: "An ambient oscilloscope that draws a calm, flowing signal wave in real time." },
      { property: "og:title", content: "Signal Wave — Canton Open Intelligence" },
      { property: "og:description", content: "Ambient sonar-style waveform with the analyst's voice traced in amber." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: SignalWave,
});

const FFT = 2048;
const PEAK = 0.6;
const LIFE_MS = 800;
type P = { x: number; y: number; vx: number; vy: number; r: number; born: number; color: string };

function SignalWave() {
  const ref = useRef<HTMLCanvasElement>(null);
  const speaking = useRef(false);

  // Assistant announces speech via BroadcastChannel("signal-wave") { speaking: boolean }
  useEffect(() => {
    const bc = new BroadcastChannel("signal-wave");
    bc.onmessage = (e) => { speaking.current = !!e.data?.speaking; };
    return () => bc.close();
  }, []);

  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext("2d")!;
    const css = getComputedStyle(document.documentElement);
    const BG = css.getPropertyValue("--wave-bg").trim();
    const BLUE = css.getPropertyValue("--wave-primary").trim();
    const AMBER = css.getPropertyValue("--wave-secondary").trim();

    const cur = new Float32Array(FFT);
    const parts: P[] = [];
    let raf = 0;

    // Ambient trace: drifting harmonics with a slow swell, so peaks surface and fade on their own.
    const paint = (now: number) => {
      const t = now / 1000;
      const swell = 0.45 + 0.4 * Math.sin(t / 9) + 0.12 * Math.sin(t / 3.7 + 1.2);
      const a = Math.max(0.08, Math.min(1, swell));
      for (let i = 0; i < FFT; i++) {
        const x = (i / FFT) * Math.PI * 2;
        cur[i] =
          a * (
            0.62 * Math.sin(x * 3 + t * 1.1) +
            0.24 * Math.sin(x * 7 - t * 0.7) +
            0.12 * Math.sin(x * 13 + t * 1.9) +
            0.06 * Math.sin(x * 29 - t * 2.6)
          );
      }
    };

    const resize = () => {
      const d = devicePixelRatio || 1;
      canvas.width = innerWidth * d; canvas.height = innerHeight * d;
      ctx.setTransform(d, 0, 0, d, 0, 0);
    };
    resize(); addEventListener("resize", resize);

    const easeOutQuad = (t: number) => 1 - (1 - t) * (1 - t);

    // Quadratic curve through each sample point (midpoint smoothing)
    const trace = (s: Float32Array, color: string, width: number, offY: number, phase: number, now: number) => {
      const W = innerWidth, H = innerHeight, n = s.length, step = W / (n - 1), amp = H * 0.32;
      const pt = (i: number) => {
        const v = s[(i + phase + n) % n];
        return [i * step, H / 2 + offY - v * amp, v] as const;
      };
      ctx.beginPath();
      let [x0, y0] = pt(0); ctx.moveTo(x0, y0);
      for (let i = 1; i < n - 1; i++) {
        const [x, y] = pt(i), [xn, yn] = pt(i + 1);
        ctx.quadraticCurveTo(x, y, (x + xn) / 2, (y + yn) / 2);
      }
      const [xl, yl] = pt(n - 1); ctx.lineTo(xl, yl);
      ctx.strokeStyle = color; ctx.lineWidth = width; ctx.stroke();

      // Peaks above threshold: 3–5 particles drifting along the tangent
      for (let i = 2; i < n - 2; i++) {
        const [, , v] = pt(i);
        const a = Math.abs(v);
        if (a < PEAK || a < Math.abs(pt(i - 1)[2]) || a < Math.abs(pt(i + 1)[2])) continue;
        if (Math.random() > 0.15) continue;
        const [x, y] = pt(i), [xa, ya] = pt(i - 2), [xb, yb] = pt(i + 2);
        let tx = xb - xa, ty = yb - ya; const len = Math.hypot(tx, ty) || 1; tx /= len; ty /= len;
        const outward = v > 0 ? -1 : 1;
        const count = 3 + Math.floor(Math.random() * 3);
        for (let k = 0; k < count; k++) {
          const dir = Math.random() < 0.5 ? -1 : 1, sp = 0.4 + Math.random() * 0.8;
          parts.push({ x, y, vx: tx * dir * sp, vy: ty * dir * sp + outward * 0.25, r: 1 + Math.random() * 2, born: now, color });
        }
      }
    };

    const frame = (now: number) => {
      const W = innerWidth, H = innerHeight;
      paint(now);

      ctx.fillStyle = BG; ctx.fillRect(0, 0, W, H);
      const talking = speaking.current || (typeof speechSynthesis !== "undefined" && speechSynthesis.speaking);
      if (talking) trace(cur, AMBER, 1.5, 40, Math.floor(FFT / 7), now);
      trace(cur, BLUE, 2, 0, 0, now);

      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i], t = (now - p.born) / LIFE_MS;
        if (t >= 1) { parts.splice(i, 1); continue; }
        p.x += p.vx; p.y += p.vy;
        ctx.globalAlpha = 1 - easeOutQuad(t);
        ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
      if (parts.length > 600) parts.splice(0, parts.length - 600);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); removeEventListener("resize", resize); };
  }, []);

  return (
    <div className="fixed inset-0 overflow-hidden" style={{ background: "var(--wave-bg)" }}>
      <canvas ref={ref} className="block h-full w-full" />
      <div className="pointer-events-none absolute bottom-5 left-5" style={{ color: "var(--wave-label)", fontSize: 12 }}>
        Signal Wave
      </div>
    </div>
  );
}

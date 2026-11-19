import { useCallback, useEffect, useRef, useState } from "react";

const LIME = ["#e6ff6a", "#d4f04a", "#f2ffa8", "#c8e83a", "#ffffff"];

/** Secret-door surprise: animated smiley + message for 5s, then a 5s lime confetti burst, with replay. */
export function SecretDoorModal({ onClose }: { onClose: () => void }) {
  const [phase, setPhase] = useState<"msg" | "boom" | "end">("msg");
  const [run, setRun] = useState(0);
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    setPhase("msg");
    const t1 = setTimeout(() => setPhase("boom"), 5000);
    const t2 = setTimeout(() => setPhase("end"), 10000);
    return () => { clearTimeout(t1); clearTimeout(t2); };
  }, [run]);

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);

  useEffect(() => {
    if (phase !== "boom" || !canvas.current) return;
    const c = canvas.current, ctx = c.getContext("2d")!;
    const dpr = window.devicePixelRatio || 1;
    const W = window.innerWidth, H = window.innerHeight;
    c.width = W * dpr; c.height = H * dpr; ctx.scale(dpr, dpr);
    type P = { x: number; y: number; vx: number; vy: number; r: number; s: number; c: string; rot: number; vr: number };
    const ps: P[] = [];
    const burst = (n: number) => {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2, sp = 6 + Math.random() * 14;
        ps.push({ x: W / 2, y: H / 2, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 4, r: 4 + Math.random() * 6, s: Math.random(), c: LIME[(Math.random() * LIME.length) | 0] ?? "#e6ff6a", rot: Math.random() * 6, vr: (Math.random() - 0.5) * 0.4 });
      }
    };
    burst(260);
    const start = performance.now();
    let last = start, raf = 0, nextBurst = 1200;
    const tick = (now: number) => {
      const el = now - start;
      if (el > nextBurst && el < 4000) { burst(120); nextBurst += 1200; }
      const dt = Math.min(2, (now - last) / 16.7); last = now;
      ctx.clearRect(0, 0, W, H);
      const fade = el > 4200 ? Math.max(0, 1 - (el - 4200) / 800) : 1;
      ctx.globalAlpha = fade;
      for (const p of ps) {
        p.vy += 0.25 * dt; p.vx *= 0.99; p.vy *= 0.99;
        p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillStyle = p.c;
        if (p.s > 0.5) ctx.fillRect(-p.r, -p.r / 2, p.r * 2, p.r); else { ctx.beginPath(); ctx.arc(0, 0, p.r / 1.5, 0, 7); ctx.fill(); }
        ctx.restore();
      }
      if (el < 5000) raf = requestAnimationFrame(tick); else ctx.clearRect(0, 0, W, H);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [phase, run]);

  const replay = useCallback(() => setRun((r) => r + 1), []);

  return (
    <div className="ci-dash vo-back sd-back" role="dialog" aria-modal="true" aria-label="Secret door" onClick={onClose}>
      <canvas ref={canvas} className="sd-confetti" aria-hidden="true" />
      {phase === "msg" && (
        <div key={run} className="vo-card sd-card" onClick={(e) => e.stopPropagation()}>
          <button type="button" className="vo-x" aria-label="Close" onClick={onClose}>×</button>
          <svg className="sd-smile" viewBox="0 0 120 120" aria-hidden="true">
            <circle cx="60" cy="60" r="54" fill="#e6ff6a" />
            <g className="sd-eyes"><ellipse cx="42" cy="48" rx="7" ry="10" fill="#0b0b0c" /><ellipse cx="78" cy="48" rx="7" ry="10" fill="#0b0b0c" /></g>
            <path className="sd-mouth" d="M34 70 Q60 98 86 70" stroke="#0b0b0c" strokeWidth="7" fill="none" strokeLinecap="round" />
          </svg>
          <h2 className="sd-title">Congratulations, you found a secret door!</h2>
          <p className="vo-p">Check back daily for network rewards.</p>
        </div>
      )}
      {phase === "end" && (
        <div className="sd-end" onClick={(e) => e.stopPropagation()}>
          <button type="button" className="vo-btn sd-replay" onClick={replay}>↻ Replay</button>
          <button type="button" className="vo-link" onClick={onClose}>Close</button>
        </div>
      )}
    </div>
  );
}

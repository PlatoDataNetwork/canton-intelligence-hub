// @ts-nocheck -- typed-array indexing in a tight canvas loop
import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";

export const Route = createFileRoute("/signal-wave")({
  head: () => ({
    meta: [
      { title: "Signal Wave — Canton Open Intelligence" },
      { name: "description", content: "An ambient oscilloscope that turns live microphone input into a calm, flowing signal wave." },
      { property: "og:title", content: "Signal Wave — Canton Open Intelligence" },
      { property: "og:description", content: "Ambient sonar-style waveform driven by your microphone, with the analyst's voice in amber." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: SignalWave,
});

type Mode = "live" | "playback";
type Particle = { x: number; y: number; vx: number; vy: number; life: number };
const N = 256;
const MAX_FRAMES = 600;

function SignalWave() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [mode, setMode] = useState<Mode>("live");
  const [micError, setMicError] = useState<string | null>(null);
  const modeRef = useRef<Mode>("live");
  const speakingRef = useRef(false);
  const recording = useRef<Float32Array[]>([]);
  modeRef.current = mode;

  // The assistant can announce speech on this channel: { speaking: boolean }
  useEffect(() => {
    const bc = new BroadcastChannel("signal-wave");
    bc.onmessage = (e) => { speakingRef.current = !!e.data?.speaking; };
    return () => bc.close();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext("2d")!;
    const css = getComputedStyle(document.documentElement);
    const c = (n: string) => css.getPropertyValue(n).trim();
    const colors = { bg: c("--wave-bg"), a: c("--wave-primary"), b: c("--wave-secondary"), grid: c("--wave-grid") };

    let analyser: AnalyserNode | null = null;
    let stream: MediaStream | null = null;
    let audio: AudioContext | null = null;
    const buf = new Float32Array(N * 4);
    const smooth = new Float32Array(N);
    const particles: Particle[] = [];
    let raf = 0, t = 0, playIdx = 0;

    navigator.mediaDevices?.getUserMedia({ audio: true }).then((s) => {
      stream = s;
      audio = new AudioContext();
      analyser = audio.createAnalyser();
      analyser.fftSize = N * 4;
      analyser.smoothingTimeConstant = 0.85;
      audio.createMediaStreamSource(s).connect(analyser);
    }).catch(() => setMicError("Microphone unavailable"));

    const resize = () => {
      const dpr = window.devicePixelRatio || 1;
      canvas.width = innerWidth * dpr; canvas.height = innerHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize(); addEventListener("resize", resize);

    const drawLine = (data: Float32Array, color: string, offY: number, gain: number, W: number, H: number) => {
      ctx.beginPath();
      for (let i = 0; i < N; i++) {
        const x = (i / (N - 1)) * W;
        const y = H / 2 + offY + data[i]! * H * 0.35 * gain;
        i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.strokeStyle = color; ctx.lineWidth = 1.6;
      ctx.shadowColor = color; ctx.shadowBlur = 12;
      ctx.stroke(); ctx.shadowBlur = 0;
    };

    const frame = () => {
      t += 1 / 60;
      const W = innerWidth, H = innerHeight;
      let cur = new Float32Array(N);
      if (modeRef.current === "live") {
        if (analyser) {
          analyser.getFloatTimeDomainData(buf);
          for (let i = 0; i < N; i++) cur[i] = buf[i * 4];
          recording.current.push(cur.slice());
          if (recording.current.length > MAX_FRAMES) recording.current.shift();
        }
      } else {
        const rec = recording.current;
        if (rec.length > 1) {
          const f = playIdx % rec.length, a = rec[Math.floor(f)], b = rec[(Math.floor(f) + 1) % rec.length], k = f % 1;
          for (let i = 0; i < N; i++) cur[i] = a![i]! * (1 - k) + b![i]! * k;
          playIdx += 0.5;
        } else {
          for (let i = 0; i < N; i++) cur[i] = Math.sin(i / 14 + t * 1.4) * 0.08 * Math.sin(t * 0.5);
        }
      }
      let rms = 0;
      for (let i = 0; i < N; i++) { smooth[i]! += (cur[i]! - smooth[i]!) * 0.25; rms += smooth[i]! ** 2; }
      rms = Math.sqrt(rms / N);

      ctx.fillStyle = colors.bg; ctx.globalAlpha = 0.35; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1;
      ctx.strokeStyle = colors.grid; ctx.lineWidth = 0.5;
      for (let x = 0; x < W; x += 80) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
      for (let y = H / 2 % 80; y < H; y += 80) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }

      const speaking = speakingRef.current || (typeof speechSynthesis !== "undefined" && speechSynthesis.speaking);
      if (speaking) {
        const amber = new Float32Array(N);
        for (let i = 0; i < N; i++) amber[i] = smooth[(i + 12) % N] * 0.7 + Math.sin(i / 9 - t * 3) * 0.05;
        ctx.globalAlpha = 0.75; drawLine(amber, colors.b, 28, 1.6, W, H); ctx.globalAlpha = 1;
      }
      const gain = 1.5 + rms * 6;
      drawLine(smooth, colors.a, 0, gain, W, H);

      for (let i = 2; i < N - 2; i += 3) {
        const v = smooth[i]!;
        if (Math.abs(v) > 0.06 && Math.abs(v) >= Math.abs(smooth[i - 2]) && Math.abs(v) >= Math.abs(smooth[i + 2]) && Math.random() < 0.3) {
          particles.push({ x: (i / (N - 1)) * W, y: H / 2 + v * H * 0.35 * gain, vx: (Math.random() - 0.5) * 0.4, vy: -Math.random() * 0.6 * Math.sign(v || 1), life: 1 });
        }
      }
      const fade = Math.min(1, 0.4 + rms * 8);
      ctx.fillStyle = colors.a;
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i]!;
        p.x += p.vx; p.y += p.vy; p.life -= 0.012 / fade;
        if (p.life <= 0) { particles.splice(i, 1); continue; }
        ctx.globalAlpha = p.life * fade * 0.8;
        ctx.beginPath(); ctx.arc(p.x, p.y, 1.2, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
      if (particles.length > 400) particles.splice(0, particles.length - 400);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf); removeEventListener("resize", resize);
      stream?.getTracks().forEach((tr) => tr.stop()); audio?.close();
    };
  }, []);

  return (
    <div className="fixed inset-0 overflow-hidden" style={{ background: "var(--wave-bg)" }}>
      <canvas ref={canvasRef} className="block h-full w-full" />
      <button
        onClick={() => setMode((m) => (m === "live" ? "playback" : "live"))}
        aria-label={`Switch to ${mode === "live" ? "playback" : "live mic"} mode`}
        className="absolute right-5 top-5 rounded-full border px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.2em] transition-opacity hover:opacity-100"
        style={{ color: "var(--wave-label)", borderColor: "var(--wave-grid)", opacity: 0.7 }}
      >
        <span style={{ color: mode === "live" ? "var(--wave-primary)" : "var(--wave-secondary)" }}>●</span>{" "}
        {mode === "live" ? (micError ?? "Live") : "Playback"}
      </button>
      <div className="pointer-events-none absolute bottom-5 left-5 font-mono text-[11px] uppercase tracking-[0.3em]" style={{ color: "var(--wave-label)", opacity: 0.6 }}>
        Signal Wave
      </div>
    </div>
  );
}

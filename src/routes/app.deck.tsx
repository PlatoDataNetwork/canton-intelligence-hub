import { useCallback, useEffect, useRef, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import "@/components/dashboard/deck.css";

/* Slide pictures live on the Lovable asset host; canton.w3ai.io (Vercel) has no /__l5e/ path and returned HTML for them, so always load them absolutely. */
const ASSET_HOST = "https://canton-ecosystem-compass.lovable.app";
const imgs = Object.entries(import.meta.glob("@/assets/deck/s-*.jpg.asset.json", { eager: true, import: "default" }) as Record<string, { url: string }>)
  .sort(([a], [b]) => a.localeCompare(b)).map(([, v]) => ASSET_HOST + v.url);


/** Slide titles plus the Terminal page each slide talks about. */
const SLIDES: Array<[string, string?, string?]> = [
  ["Welcome to Canton Open Intelligence", "", "Overview"],
  ["Unveiling institutional blockchain data", "registry", "Registry"],
  ["Why it matters"],
  ["The intelligence gap"],
  ["Enter the Terminal", "", "Overview"],
  ["Illuminating the dark matter", "github", "GitHub"],
  ["Nine lenses on one ecosystem"],
  ["The Map", "universe", "Galaxy"],
  ["The Pulse", "feed", "Signals"],
  ["The Intel", "whitepapers", "Whitepapers"],
  ["The Open Intelligence Engine", "coverage", "Sources"],
  ["What is built, and who runs it", "registry", "Registry"],
  ["For builders: where the code is moving", "developers", "Developers"],
  ["For issuers and institutions", "research", "Research"],
  ["Canton Index Protocol", "index", "Index"],
  ["A free utility for the whole network", "method", "Methodology"],
  ["The grant"],
  ["The more people who understand Canton, the stronger it becomes", "", "Enter the Terminal"],
];

const T = "CantonSignals Deck — Canton Open Intelligence";
const D = "Interactive 18-slide CantonSignals deck: why Canton matters, the Map, Pulse and Intel, the Canton Index and the community grant.";
export const Route = createFileRoute("/app/deck")({
  head: () => ({ meta: [{ title: T }, { name: "description", content: D }, { property: "og:title", content: T }, { property: "og:description", content: D }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  component: DeckPage,
});

function DeckPage() {
  const n = imgs.length;
  const [i, setI] = useState(0);
  const [play, setPlay] = useState(false);
  const [full, setFull] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const thumbs = useRef<HTMLDivElement>(null);
  const go = useCallback((j: number) => setI(Math.min(Math.max(j, 0), n - 1)), [n]);

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest("input,textarea,select")) return;
      if (["ArrowRight", "PageDown", " "].includes(e.key)) { e.preventDefault(); setI((x) => Math.min(x + 1, n - 1)); }
      else if (["ArrowLeft", "PageUp"].includes(e.key)) { e.preventDefault(); setI((x) => Math.max(x - 1, 0)); }
      else if (e.key === "Home") setI(0); else if (e.key === "End") setI(n - 1);
      else if (e.key === "f") stage.current?.requestFullscreen?.();
    };
    const fs = () => setFull(!!document.fullscreenElement);
    document.addEventListener("keydown", k); document.addEventListener("fullscreenchange", fs);
    return () => { document.removeEventListener("keydown", k); document.removeEventListener("fullscreenchange", fs); };
  }, [n]);
  useEffect(() => {
    if (!play) return;
    const t = setInterval(() => setI((x) => (x + 1) % n), 6000);
    return () => clearInterval(t);
  }, [play, n]);
  useEffect(() => { thumbs.current?.querySelector<HTMLElement>(`[data-j="${i}"]`)?.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" }); new Image().src = imgs[i + 1] ?? ""; }, [i]);

  const sx = useRef<number | null>(null);
  const [title, to, label] = SLIDES[i] ?? [`Slide ${i + 1}`];
  return (
    <div className="dkx">
      <header className="dkx-head">
        <div><div className="eyebrow">CantonSignals · Deck</div><h1>Canton Open Intelligence</h1><p className="lede">18 slides on how CantonSignals maps, tracks and explains the Canton Network.</p></div>
        <a className="dkx-btn" href="/api/public/whitepaper-pdf?slug=cantonsignals-deck">Download PDF ↓</a>
      </header>
      <div className={`dkx-stage${full ? " full" : ""}`} ref={stage}
        onTouchStart={(e) => { sx.current = e.touches[0]?.clientX ?? null; }}
        onTouchEnd={(e) => { if (sx.current == null) return; const dx = (e.changedTouches[0]?.clientX ?? sx.current) - sx.current; sx.current = null; if (Math.abs(dx) > 50) go(i + (dx < 0 ? 1 : -1)); }}>
        <div className="dkx-progress"><span style={{ width: `${((i + 1) / n) * 100}%` }} /></div>
        <img key={i} src={imgs[i]} alt={`Slide ${i + 1}: ${title}`} className="dkx-slide" />
        <button className="dkx-hot l" aria-label="Previous slide" onClick={() => go(i - 1)} disabled={i === 0}>‹</button>
        <button className="dkx-hot r" aria-label="Next slide" onClick={() => go(i + 1)} disabled={i === n - 1}>›</button>
      </div>
      <div className="dkx-bar">
        <span className="dkx-count">{String(i + 1).padStart(2, "0")} / {n}</span>
        <strong className="dkx-title">{title}</strong>
        {label != null && <Link className="dkx-btn primary" to="/app/$" params={{ _splat: to ?? "" }}>{label === "Overview" ? "Overview" : `Explore ${label}`} →</Link>}
        <button className="dkx-btn" onClick={() => setPlay((p) => !p)}>{play ? "Pause ❚❚" : "Autoplay ▶"}</button>
        <a className="dkx-btn" href="/api/public/whitepaper-pdf?slug=cantonsignals-deck">Download PDF ↓</a>
        <button className="dkx-btn" onClick={() => stage.current?.requestFullscreen?.()}>Full screen ⤢</button>
      </div>
      <div className="dkx-thumbs" ref={thumbs}>
        {imgs.map((u, j) => (
          <button key={u} data-j={j} className={j === i ? "on" : ""} onClick={() => go(j)} aria-label={`Slide ${j + 1}: ${SLIDES[j]?.[0]}`}>
            <img src={u} alt="" loading="lazy" /><span>{j + 1}</span>
          </button>
        ))}
      </div>
      <p className="dkx-hint">Use ← → keys, swipe, or click a thumbnail. Press F for full screen.</p>
    </div>
  );
}

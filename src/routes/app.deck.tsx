import { useCallback, useEffect, useRef, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import "@/components/dashboard/deck.css";
import { LiveSlide, useDeckStats, type LiveKind } from "@/components/dashboard/DeckLive";
import deckImages from '../../public/media/deck.json';
import { ResponsiveImage } from '@/components/ResponsiveImage';
import { imageKey, responsiveSource, type ImageCatalog } from '@/lib/responsive-image';

/* Slide pictures live on the Lovable asset host; canton.w3ai.io (Vercel) has no /__l5e/ path and returned HTML for them, so always load them absolutely. */
const ASSET_HOST = "https://canton-ecosystem-compass.lovable.app";
const DECK_IMAGES = deckImages as ImageCatalog;
const SLIDE_SIZES = '(max-width: 720px) calc(100vw - 32px), (max-width: 1500px) calc(100vw - 300px), 1200px';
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

/** Live slides (rendered from current site data) inserted after the given picture slide index. */
const LIVE: Array<{ after: number; kind: LiveKind; title: string; to: string; label: string }> = [
  { after: 0, kind: "numbers", title: "The Canton Network, mapped today", to: "", label: "Overview" },
  { after: 12, kind: "developers", title: "Developers", to: "developers", label: "Developers" },
  { after: 12, kind: "showcase", title: "Showcase", to: "showcase", label: "Showcase" },
  { after: 14, kind: "index", title: "CIPX Index", to: "index", label: "CIPX Index" },
  { after: 14, kind: "research", title: "Research", to: "research", label: "Research" },
];
type Slide = { img?: string; kind?: LiveKind; title: string; to?: string | undefined; label?: string | undefined };
const DECK: Slide[] = imgs.flatMap((img, j) => {
  const [title, to, label] = SLIDES[j] ?? [`Slide ${j + 1}`];
  return [{ img, title, to, label }, ...LIVE.filter((l) => l.after === j)];
});

const T = "CantonSignals Deck — Canton Open Intelligence";
const D = "Interactive CantonSignals deck: why Canton matters, the Map, Pulse and Intel, the Canton Index and the community grant.";
export const Route = createFileRoute("/app/deck")({
  head: () => ({ meta: [{ title: T }, { name: "description", content: D }, { property: "og:title", content: T }, { property: "og:description", content: D }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary_large_image" }] }),
  component: DeckPage,
});

function DeckPage() {
  const n = DECK.length;
  const stats = useDeckStats();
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
  useEffect(() => {
    thumbs.current?.querySelector<HTMLElement>(`[data-j="${i}"]`)?.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" });
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
    const next = DECK[i + 1]?.img;
    if (!next || connection?.saveData || connection?.effectiveType === '2g') return;
    const candidates = responsiveSource(DECK_IMAGES[imageKey(next)], SLIDE_SIZES, next);
    const image = new Image(); image.decoding = 'async'; image.fetchPriority = 'low';
    if (candidates.srcSet) { image.sizes = SLIDE_SIZES; image.srcset = candidates.srcSet; }
    image.src = candidates.src;
  }, [i]);

  const sx = useRef<number | null>(null);
  const cur: Slide = DECK[i] ?? { title: "" }; const { title, to, label } = cur;
  return (
    <div className="dkx">
      <header className="dkx-head">
        <div><div className="eyebrow">CantonSignals · Deck</div><h1>Canton Open Intelligence</h1><p className="lede">{n} slides on how CantonSignals maps, tracks and explains the Canton Network.</p></div>
        <a className="dkx-btn" href="/api/public/whitepaper-pdf?slug=cantonsignals-deck">Download PDF ↓</a>
      </header>
      <div className={`dkx-stage${full ? " full" : ""}`} ref={stage}
        onTouchStart={(e) => { sx.current = e.touches[0]?.clientX ?? null; }}
        onTouchEnd={(e) => { if (sx.current == null) return; const dx = (e.changedTouches[0]?.clientX ?? sx.current) - sx.current; sx.current = null; if (Math.abs(dx) > 50) go(i + (dx < 0 ? 1 : -1)); }}>
        <div className="dkx-progress"><span style={{ width: `${((i + 1) / n) * 100}%` }} /></div>
        {cur.kind ? <LiveSlide key={i} kind={cur.kind} stats={stats} /> : <ResponsiveImage key={i} src={cur.img} image={cur.img ? DECK_IMAGES[imageKey(cur.img)] : undefined}
          sizes={full ? '100vw' : SLIDE_SIZES} priority={i === 0} loading="eager" alt={`Slide ${i + 1}: ${title}`} className="dkx-slide" />}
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
        {DECK.map((d, j) => (
          <button key={j} data-j={j} className={j === i ? "on" : ""} onClick={() => go(j)} aria-label={`Slide ${j + 1}: ${d.title}`}>
            {d.img ? <ResponsiveImage src={d.img} image={DECK_IMAGES[imageKey(d.img)]} sizes="(max-width: 640px) 106px, 146px" alt="" loading="lazy" /> : <div className="dkx-live">LIVE · {d.title}</div>}<span>{j + 1}</span>
          </button>
        ))}
      </div>
      <p className="dkx-hint">Use ← → keys, swipe, or click a thumbnail. Press F for full screen.</p>
    </div>
  );
}

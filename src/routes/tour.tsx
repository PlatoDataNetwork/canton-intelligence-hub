import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight, Download, Loader2 } from "lucide-react";
import { SiteLayout, meta } from "@/components/site/SiteLayout";
import SHOTS from "@/tour/tour-manifest.json";
import { zipStore } from "@/tour/zip-store";
import "@/tour/tour.css";

type Shot = { section: string; page: string; route: string; part: string; n: number; of: number; src: string; thumb: string; file: string };
const ALL = SHOTS as Shot[];
const SECTIONS = ["All", ...new Set(ALL.map((s) => s.section))];

export const Route = createFileRoute("/tour")({
  head: () => {
    const m = meta(
      "Site Tour — Canton Signals screenshots",
      "Full-screen screenshots of every Canton Signals page and dashboard view, with a viewer and downloads for video and brand use.",
    );
    return { meta: [...m.meta, { name: "robots", content: "noindex" }] };
  },
  component: Tour,
});

function save(blob: Blob | string, name: string) {
  const url = typeof blob === "string" ? blob : URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  if (typeof blob !== "string") setTimeout(() => URL.revokeObjectURL(url), 4000);
}

function Tour() {
  const [section, setSection] = useState("All");
  const [page, setPage] = useState("All pages");
  const [at, setAt] = useState(0);
  const [zip, setZip] = useState<{ done: number; total: number } | null>(null);
  const [zipError, setZipError] = useState("");
  const strip = useRef<HTMLDivElement>(null);

  const inSection = useMemo(() => (section === "All" ? ALL : ALL.filter((s) => s.section === section)), [section]);
  const pages = useMemo(() => ["All pages", ...new Set(inSection.map((s) => s.page))], [inSection]);
  const shots = useMemo(() => (page === "All pages" ? inSection : inSection.filter((s) => s.page === page)), [inSection, page]);
  const shot = shots[Math.min(at, shots.length - 1)]!;

  const go = useCallback((d: number) => setAt((i) => (i + d + shots.length) % shots.length), [shots.length]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement | null)?.closest("input, select, textarea")) return;
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go]);

  // Keep the selected card in view inside the strip without moving the page.
  useEffect(() => {
    const box = strip.current, card = box?.querySelector<HTMLElement>('[aria-current="true"]');
    if (!box || !card) return;
    const left = card.offsetLeft - (box.clientWidth - card.clientWidth) / 2;
    box.scrollTo({ left, behavior: "smooth" });
  }, [at, shots]);

  const label = (s: Shot) => `${s.page}${s.part ? ` · ${s.part.replace(/^(Tab|Detail): /, "")}` : ""}`;

  async function downloadSet() {
    setZipError(""); setZip({ done: 0, total: shots.length });
    try {
      const files: { name: string; data: Uint8Array }[] = [];
      for (const s of shots) {
        const r = await fetch(s.src);
        if (!r.ok) throw new Error(s.file);
        files.push({ name: s.src.replace(/^\/tour\//, ""), data: new Uint8Array(await r.arrayBuffer()) });
        setZip({ done: files.length, total: shots.length });
      }
      const slug = (page !== "All pages" ? page : section === "All" ? "all" : section).toLowerCase().replace(/[^a-z0-9]+/g, "-");
      save(zipStore(files), `canton-signals-tour-${slug}.zip`);
    } catch {
      setZipError("The download could not be completed. Please try again.");
    } finally {
      setZip(null);
    }
  }

  return (
    <SiteLayout>
      <section className="site-page-head">
        <div className="site-eyebrow">Brand · Site tour</div>
        <h1 className="site-h1" style={{ textAlign: "left" }}>
          Every page,<br />
          <em>ready for the cut.</em>
        </h1>
        <p className="site-p">
          {ALL.length} full-screen screenshots of the Canton Signals website and dashboard, captured at 1920 × 1080 in
          scroll order. Browse them here, download a single frame, or take the whole set as a zip.
        </p>
      </section>

      <section className="site-sec tour">
        <div className="tour-bar">
          <div className="tour-chips" role="tablist" aria-label="Section">
            {SECTIONS.map((s) => (
              <button key={s} type="button" role="tab" aria-selected={section === s} className="tour-chip" onClick={() => { setSection(s); setPage("All pages"); setAt(0); }}>
                {s}
                <span>{s === "All" ? ALL.length : ALL.filter((x) => x.section === s).length}</span>
              </button>
            ))}
          </div>
          <label className="tour-select">
            <span>Page</span>
            <select value={page} onChange={(e) => { setPage(e.target.value); setAt(0); }}>
              {pages.map((p) => <option key={p}>{p}</option>)}
            </select>
          </label>
        </div>

        <figure className="tour-stage">
          <div className="tour-frame">
            <img key={shot.src} src={shot.src} alt={`${label(shot)} — screenshot ${shot.n} of ${shot.of}`} width={1920} height={1080} />
            <button type="button" className="tour-nav prev" aria-label="Previous screenshot" onClick={() => go(-1)}><ChevronLeft /></button>
            <button type="button" className="tour-nav next" aria-label="Next screenshot" onClick={() => go(1)}><ChevronRight /></button>
          </div>
          <figcaption className="tour-cap">
            <div>
              <div className="tour-title">{label(shot)}</div>
              <div className="tour-meta">
                {shot.section} · <code>{shot.route}</code> · frame {shot.n} of {shot.of} · {Math.min(at, shots.length - 1) + 1} / {shots.length} in view
              </div>
            </div>
            <div className="tour-actions">
              <button type="button" className="site-btn yellow tour-btn" onClick={() => save(shot.src, shot.file)}>
                <Download size={16} /> Download image
              </button>
              <button type="button" className="site-btn ghost tour-btn" disabled={!!zip} onClick={downloadSet}>
                {zip ? <><Loader2 size={16} className="tour-spin" /> {zip.done} / {zip.total}</> : <><Download size={16} /> Download {shots.length === ALL.length ? "all" : "these"} {shots.length} (.zip)</>}
              </button>
            </div>
          </figcaption>
          {zipError && <p className="tour-error" role="alert">{zipError}</p>}
        </figure>

        <div className="tour-strip-wrap">
          <button type="button" className="tour-nav strip prev" aria-label="Scroll screenshots back" onClick={() => strip.current?.scrollBy({ left: -strip.current.clientWidth * 0.8, behavior: "smooth" })}><ChevronLeft /></button>
          <div className="tour-strip" ref={strip}>
            {shots.map((s, i) => (
              <button key={s.src} type="button" className="tour-card" aria-current={i === Math.min(at, shots.length - 1)} onClick={() => setAt(i)}>
                <img src={s.thumb} alt="" loading="lazy" width={480} height={270} />
                <span className="tour-card-t">{label(s)}</span>
                <span className="tour-card-m">{s.n} / {s.of}</span>
              </button>
            ))}
          </div>
          <button type="button" className="tour-nav strip next" aria-label="Scroll screenshots forward" onClick={() => strip.current?.scrollBy({ left: strip.current.clientWidth * 0.8, behavior: "smooth" })}><ChevronRight /></button>
        </div>
      </section>
    </SiteLayout>
  );
}

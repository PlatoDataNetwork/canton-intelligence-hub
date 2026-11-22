import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight, Download, Loader2, Lock, RotateCcw, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { SiteLayout, meta } from "@/components/site/SiteLayout";
import SHOTS from "@/tour/tour-manifest.json";
import { zipStore } from "@/tour/zip-store";
import "@/tour/tour.css";
import { getTourUrls } from "@/tour/tour-urls.functions";
import { KitSelect } from "@/components/ui/kit-select";
import { Input } from "@/components/ui/input";

type Shot = { section: string; page: string; route: string; part: string; n: number; of: number; src: string; thumb: string; file: string; kind: string; h: number };
const ALL = SHOTS as Shot[];
const SECTIONS = ["All", ...new Set(ALL.map((s) => s.section))];
const KINDS = ["All", ...new Set(ALL.map((s) => s.kind))];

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

const PASS_KEY = "tour-pass";
const stored = () => { try { return window.sessionStorage.getItem(PASS_KEY) ?? ""; } catch { return ""; } };

/** The page opens only after the shared password is confirmed by the backend; it is kept for this browser tab only. */
function Tour() {
  const [pass, setPass] = useState("");
  const [checking, setChecking] = useState(true);
  const [entry, setEntry] = useState("");
  const [gateError, setGateError] = useState("");

  const unlock = useCallback(async (value: string, silent = false) => {
    if (!value) { setChecking(false); return; }
    setChecking(true); setGateError("");
    const { data, error } = await supabase.rpc("tour_check", { _pass: value });
    setChecking(false);
    if (error) { if (!silent) setGateError("The password could not be checked. Please try again."); return; }
    if (!data) { try { window.sessionStorage.removeItem(PASS_KEY); } catch { /* storage unavailable */ } if (!silent) setGateError("That password is not correct."); return; }
    try { window.sessionStorage.setItem(PASS_KEY, value); } catch { /* storage unavailable */ }
    setPass(value);
  }, []);

  useEffect(() => { void unlock(stored(), true); }, [unlock]);

  if (pass) return <Viewer pass={pass} />;
  return (
    <SiteLayout>
      <section className="site-page-head tour-gate">
        <div className="site-eyebrow">Brand · Site tour</div>
        <h1 className="site-h1" style={{ textAlign: "left" }}>This page is<br /><em>password protected.</em></h1>
        <form className="tour-gate-form" onSubmit={(e) => { e.preventDefault(); void unlock(entry); }}>
          <label htmlFor="tour-pass">Password</label>
          <div className="tour-gate-row">
            <Input id="tour-pass" type="password" autoComplete="current-password" value={entry} onChange={(e) => setEntry(e.target.value)} disabled={checking} required />
            <button type="submit" className="site-btn yellow tour-btn" disabled={checking || !entry}>
              {checking ? <Loader2 size={16} className="tour-spin" /> : <Lock size={16} />} {checking ? "Checking" : "Open the tour"}
            </button>
          </div>
          {gateError && <p className="tour-error" role="alert">{gateError}</p>}
        </form>
      </section>
    </SiteLayout>
  );
}

function Viewer({ pass }: { pass: string }) {
  const [removed, setRemoved] = useState<Set<string>>(new Set());
  const [showRemoved, setShowRemoved] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState("");
  const [section, setSection] = useState("All");
  const [kind, setKind] = useState("All");
  const [page, setPage] = useState("All pages");
  const [at, setAt] = useState(0);
  const [zip, setZip] = useState<{ done: number; total: number } | null>(null);
  const [zipError, setZipError] = useState("");
  const strip = useRef<HTMLDivElement>(null);
  const [urls, setUrls] = useState<Record<string, string>>({});
  useEffect(() => {
    let alive = true;
    getTourUrls({ data: { pass } }).then((r) => { if (alive && r.ok) setUrls(r.urls); }).catch(() => {});
    return () => { alive = false; };
  }, [pass]);

  useEffect(() => {
    let alive = true;
    supabase.from("tour_removed").select("src").limit(2000).then(({ data }) => { if (alive && data) setRemoved(new Set(data.map((r) => r.src))); });
    return () => { alive = false; };
  }, []);

  // Removed screenshots leave the viewer and every download; "Show removed" brings them back for restoring.
  const pool = useMemo(() => ALL.filter((s) => removed.has(s.src) === showRemoved && (kind === "All" || s.kind === kind)), [removed, showRemoved, kind]);
  const inSection = useMemo(() => (section === "All" ? pool : pool.filter((s) => s.section === section)), [section, pool]);
  const pages = useMemo(() => ["All pages", ...new Set(inSection.map((s) => s.page))], [inSection]);
  const shots = useMemo(() => (page === "All pages" ? inSection : inSection.filter((s) => s.page === page)), [inSection, page]);
  const shot = shots[Math.min(at, shots.length - 1)];

  const go = useCallback((d: number) => { setConfirming(false); setAt((i) => (shots.length ? (i + d + shots.length) % shots.length : 0)); }, [shots.length]);

  async function setRemovedFor(src: string, value: boolean) {
    setBusy(true); setActionError("");
    const { error } = await supabase.rpc("tour_set_removed", { _src: src, _removed: value, _pass: pass });
    setBusy(false); setConfirming(false);
    if (error) { setActionError(value ? "The image could not be deleted. Please try again." : "The image could not be restored. Please try again."); return; }
    setRemoved((cur) => { const next = new Set(cur); if (value) next.add(src); else next.delete(src); return next; });
  }

  const [confirmAll, setConfirmAll] = useState(false);
  async function setRemovedAll(value: boolean) {
    const list = shots.map((x) => x.src);
    setBusy(true); setActionError("");
    const done: string[] = [];
    for (const src of list) {
      const { error } = await supabase.rpc("tour_set_removed", { _src: src, _removed: value, _pass: pass });
      if (!error) done.push(src);
    }
    setBusy(false); setConfirmAll(false); setConfirming(false); setAt(0);
    setRemoved((cur) => { const next = new Set(cur); for (const src of done) { if (value) next.add(src); else next.delete(src); } return next; });
    if (done.length < list.length) setActionError(`${list.length - done.length} of ${list.length} images could not be ${value ? "deleted" : "restored"}. Please try again.`);
  }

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

  const label = (s: Shot) => `${s.page}${s.part ? ` · ${s.part.replace(/^(Tab|Detail|View): /, "")}` : ""}${s.kind === "Full page" ? " · full page" : ""}`;

  async function downloadSet() {
    setZipError(""); setZip({ done: 0, total: shots.length });
    try {
      const files: { name: string; data: Uint8Array }[] = [];
      for (const s of shots) {
        const r = await fetch(urls[s.src] ?? "");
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
          {ALL.length - removed.size} screenshots of the Canton Signals website and dashboard at 1920 wide: single screens in scroll
          order, plus one full-page image of every screen from top to bottom. Browse them here, download a
          single image, or take a set as a zip.
        </p>
      </section>

      <section className="site-sec tour">
        <div className="tour-bar">
          <div className="tour-chips" role="tablist" aria-label="Section">
            {SECTIONS.map((s) => (
              <button key={s} type="button" role="tab" aria-selected={section === s} className="tour-chip" onClick={() => { setSection(s); setPage("All pages"); setAt(0); setConfirming(false); }}>
                {s}
                <span>{s === "All" ? pool.length : pool.filter((x) => x.section === s).length}</span>
              </button>
            ))}
          </div>
          <div className="tour-chips" role="tablist" aria-label="Capture type">
            {KINDS.map((k) => (
              <button key={k} type="button" role="tab" aria-selected={kind === k} className="tour-chip" onClick={() => { setKind(k); setPage("All pages"); setAt(0); setConfirming(false); }}>
                {k === "All" ? "All types" : `${k}s`}
              </button>
            ))}
          </div>
          <div className="tour-tools">
            <label className="tour-select">
              <span>Page</span>
              <KitSelect value={pages.includes(page) ? page : "All pages"} onChange={(e) => { setPage(e.target.value); setAt(0); setConfirming(false); }}>
                {pages.map((p) => <option key={p}>{p}</option>)}
              </KitSelect>
            </label>
            <button type="button" className="tour-chip" aria-pressed={showRemoved} onClick={() => { setShowRemoved((v) => !v); setSection("All"); setPage("All pages"); setAt(0); setConfirming(false); }}>
              {showRemoved ? "Back to tour" : "Show removed"}
              <span>{showRemoved ? ALL.length - removed.size : removed.size}</span>
            </button>
          </div>
        </div>

        {!shot ? (
          <div className="site-block tour-empty">
            <h3>{showRemoved ? "No removed screenshots" : "Nothing to show here"}</h3>
            <p>{showRemoved ? "Screenshots you delete appear here so they can be restored." : "Every screenshot in this view has been removed. Choose another section, or open Show removed to restore one."}</p>
          </div>
        ) : <>

        <figure className="tour-stage">
          <div className="tour-frame">
            <div key={shot.src} className={`tour-view${shot.h > 1300 ? " tall" : ""}`} tabIndex={shot.h > 1300 ? 0 : undefined} aria-label={shot.h > 1300 ? "Full-page screenshot, scroll to see all of it" : undefined}>
              {urls[shot.src] && <img src={urls[shot.src]}
                loading="eager" alt={`${label(shot)} — screenshot ${shot.n} of ${shot.of}`} width={1920} height={shot.h} />}
            </div>
            <button type="button" className="tour-nav prev" aria-label="Previous screenshot" onClick={() => go(-1)}><ChevronLeft /></button>
            <button type="button" className="tour-nav next" aria-label="Next screenshot" onClick={() => go(1)}><ChevronRight /></button>
          </div>
          <figcaption className="tour-cap">
            <div>
              <div className="tour-title">{label(shot)}</div>
              <div className="tour-meta">
                {showRemoved ? "Removed · " : ""}{shot.section} · {shot.kind} · <code>{shot.route}</code> · 1920 × {shot.h} · frame {shot.n} of {shot.of} · {Math.min(at, shots.length - 1) + 1} / {shots.length} in view
              </div>
            </div>
            <div className="tour-actions">
              <button type="button" className="site-btn yellow tour-btn" onClick={() => { const u = urls[shot.src]; if (u) void fetch(u).then((r) => r.blob()).then((b) => save(b, shot.file)); }}>
                <Download size={16} /> Download image
              </button>
              <button type="button" className="site-btn ghost tour-btn" disabled={!!zip} onClick={downloadSet}>
                {zip ? <><Loader2 size={16} className="tour-spin" /> {zip.done} / {zip.total}</> : <><Download size={16} /> Download {shots.length === pool.length ? "all" : "these"} {shots.length} (.zip)</>}
              </button>
              {showRemoved ? (
                <button type="button" className="site-btn ghost tour-btn" disabled={busy} onClick={() => setRemovedFor(shot.src, false)}>
                  {busy ? <Loader2 size={16} className="tour-spin" /> : <RotateCcw size={16} />} Restore image
                </button>
              ) : confirming ? (
                <>
                  <button type="button" className="site-btn tour-btn tour-danger" disabled={busy} onClick={() => setRemovedFor(shot.src, true)}>
                    {busy ? <Loader2 size={16} className="tour-spin" /> : <Trash2 size={16} />} Confirm delete
                  </button>
                  <button type="button" className="site-btn ghost tour-btn" disabled={busy} onClick={() => setConfirming(false)}>Cancel</button>
                </>
              ) : (
                <button type="button" className="site-btn ghost tour-btn" onClick={() => setConfirming(true)}>
                  <Trash2 size={16} /> Delete image
                </button>
              )}
              {confirmAll ? (
                <>
                  <button type="button" className="site-btn tour-btn tour-danger" disabled={busy} onClick={() => setRemovedAll(!showRemoved)}>
                    {busy ? <Loader2 size={16} className="tour-spin" /> : showRemoved ? <RotateCcw size={16} /> : <Trash2 size={16} />} Confirm {showRemoved ? "restore" : "delete"} all {shots.length}
                  </button>
                  <button type="button" className="site-btn ghost tour-btn" disabled={busy} onClick={() => setConfirmAll(false)}>Cancel</button>
                </>
              ) : (
                <button type="button" className="site-btn ghost tour-btn" disabled={busy} onClick={() => setConfirmAll(true)}>
                  {showRemoved ? <RotateCcw size={16} /> : <Trash2 size={16} />} {showRemoved ? "Restore" : "Delete"} all {shots.length}
                </button>
              )}
            </div>
          </figcaption>
          {confirmAll && <p className="tour-note">{showRemoved ? "This restores every screenshot in the current view." : "This removes every screenshot in the current view from the tour and its downloads for everyone. They can be restored from Show removed."}</p>}
          {confirming && <p className="tour-note">This removes the screenshot from the tour and its downloads for everyone. It can be restored from Show removed.</p>}
          {zipError && <p className="tour-error" role="alert">{zipError}</p>}
          {actionError && <p className="tour-error" role="alert">{actionError}</p>}
        </figure>

        <div className="tour-strip-wrap">
          <button type="button" className="tour-nav strip prev" aria-label="Scroll screenshots back" onClick={() => strip.current?.scrollBy({ left: -strip.current.clientWidth * 0.8, behavior: "smooth" })}><ChevronLeft /></button>
          <div className="tour-strip" ref={strip}>
            {shots.map((s, i) => (
              <button key={s.src} type="button" className="tour-card" aria-current={i === Math.min(at, shots.length - 1)} onClick={() => { setAt(i); setConfirming(false); }}>
                {urls[s.thumb] && <img src={urls[s.thumb]} alt="" loading="lazy" width={480} height={270} />}
                <span className="tour-card-t">{label(s)}</span>
                <span className="tour-card-m">{s.n} / {s.of}</span>
              </button>
            ))}
          </div>
          <button type="button" className="tour-nav strip next" aria-label="Scroll screenshots forward" onClick={() => strip.current?.scrollBy({ left: strip.current.clientWidth * 0.8, behavior: "smooth" })}><ChevronRight /></button>
        </div>
        </>}
      </section>
    </SiteLayout>
  );
}

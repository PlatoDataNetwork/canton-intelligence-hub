import { useEffect, useRef, useState } from "react";
import { ArrowRight, Gauge, Radio, Star, X } from "lucide-react";
import { cipxScore } from "@/lib/cipx-score";

type Item = { id: string; url: string; title: string; description: string | null; host: string | null; source_type: string; published_at: string | null; fetched_at: string | null };

const firstSentences = (s: string | null) => {
  const t = (s || "").replace(/\s+/g, " ").trim();
  const m = t.match(/^(.{40,260}?[.!?])(\s|$)/);
  return m ? m[1] : t.slice(0, 240);
};

/** Signal card: front = Signal Source, back = Signal Details with a formatted summary and the CIPX Score. */
export function IntelFlipCard({ i, kind, href }: { i: Item; kind: string; when: string; href: string; onExpand?: () => void }) {
  const [pop, setPop] = useState(false);
  const host = (i.host || "canton.w3ai.io").replace(/^www\./, "");
  const score = cipxScore(i);
  const popRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!pop) return;
    const out = (e: MouseEvent) => { if (!popRef.current?.contains(e.target as Node)) setPop(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setPop(false); };
    const t = setTimeout(() => document.addEventListener("click", out));
    document.addEventListener("keydown", esc);
    return () => { clearTimeout(t); document.removeEventListener("click", out); document.removeEventListener("keydown", esc); };
  }, [pop]);
  return (
    <div className="ifc intel-card-flip">
      <div className="ifc-inner">
        <article className="ifc-face ifc-front">
          <div className="ifc-head"><div className="ifc-prize" style={{ margin: 0 }}><Radio size={20} /><div><b>{kind} Signal</b></div></div><span className="ifc-host">{host}</span></div>
          <p className="ifc-sum"><b>{i.title}.</b> {firstSentences(i.description)}</p>
          <button type="button" className="ifc-score" onClick={() => setPop((v) => !v)} aria-expanded={pop}>
            <span className="ifc-score-n">{score.total}<small>/100</small></span>
            <span className="ifc-score-l"><b>CIPX Score {score.star && <Star size={14} className="ifc-star" aria-label="Top signal" />}</b><span>Tap for the breakdown</span></span>
            <Gauge size={18} />
          </button>
          {pop && (
            <div className="ifc-pop" ref={popRef} role="dialog" aria-label="CIPX Score breakdown">
              <button type="button" className="ifc-pop-x" onClick={() => setPop(false)} aria-label="Close"><X size={15} /></button>
              <h5>CIPX Score: {score.total}/100</h5>
              <p>Five parameters, 20 points each, scored on this signal's content. Signals above 90 earn a yellow star.</p>
              <ul>{score.parts.map((p) => (
                <li key={p.key}><div><span>{p.label}</span><span>{p.points}/{p.max}</span></div><div className="ifc-bar"><i style={{ width: `${(p.points / p.max) * 100}%` }} /></div><p>{p.why}</p></li>
              ))}</ul>
            </div>
          )}
          <a href={href} className="ifc-cta">Open Signal Page <ArrowRight size={17} /></a>
        </article>
      </div>
    </div>
  );
}

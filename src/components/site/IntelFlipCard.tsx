import { useState } from "react";
import { ArrowRight, Gauge, Globe, Radio, RefreshCw, Star } from "lucide-react";
import { cipxScore } from "@/lib/cipx-score";

type Item = { id: string; url: string; title: string; description: string | null; host: string | null; source_type: string; published_at: string | null; fetched_at: string | null };

const firstSentences = (s: string | null) => {
  const t = (s || "").replace(/\s+/g, " ").trim();
  const m = t.match(/^(.{40,260}?[.!?])(\s|$)/);
  return m ? m[1] : t.slice(0, 240);
};

/** Signal card: front = Signal Source, back = Signal Details with a formatted summary and the CIPX Score. */
export function IntelFlipCard({ i, kind, when, href }: { i: Item; kind: string; when: string; href: string; onExpand?: () => void }) {
  const [flipped, setFlipped] = useState(false);
  const [pop, setPop] = useState(false);
  const host = (i.host || "canton.w3ai.io").replace(/^www\./, "");
  const score = cipxScore(i);
  const toggle = (label: string) => (
    <button type="button" className="ifc-switch" onClick={() => { setFlipped((v) => !v); setPop(false); }} aria-label={label}>
      {label}<span className="ifc-flip"><RefreshCw size={15} /></span>
    </button>
  );
  return (
    <div className={`ifc intel-card-flip${flipped ? " flipped" : ""}`}>
      <div className="ifc-inner">
        <article className="ifc-face ifc-front" aria-hidden={flipped}>
          <div className="ifc-head"><div className="ifc-co"><span className="ifc-eyebrow">Signal Source</span><b>{host}</b></div>{toggle("Signal Details")}</div>
          <div className="ifc-prize"><Radio size={20} /><div><b>{kind} signal</b></div></div>
          <dl className="ifc-dl">
            <div><dt>Signal Source</dt><dd>{kind}</dd></div>
            <div><dt>Publisher</dt><dd>{i.host || "canton.w3ai.io"}</dd></div>
            <div><dt>Published</dt><dd>{when || "—"}</dd></div>
            <div><dt>Resource</dt><dd>{i.url ? <a href={i.url} target="_blank" rel="nofollow noopener noreferrer"><Globe size={12} /> Source page</a> : "—"}</dd></div>
          </dl>
          <a href={href} className="ifc-cta" tabIndex={flipped ? -1 : 0}>Open Signal Page <ArrowRight size={17} /></a>
        </article>
        <article className="ifc-face ifc-back" aria-hidden={!flipped}>
          <div className="ifc-head"><div className="ifc-co"><span className="ifc-eyebrow">Signal Details</span><b>{host}</b></div>{toggle("Signal Source")}</div>
          <p className="ifc-sum"><b>{i.title}.</b> {firstSentences(i.description)}</p>
          <button type="button" className="ifc-score" onClick={() => setPop((v) => !v)} aria-expanded={pop} tabIndex={flipped ? 0 : -1}>
            <span className="ifc-score-n">{score.total}<small>/100</small></span>
            <span className="ifc-score-l"><b>CIPX Score {score.star && <Star size={14} className="ifc-star" aria-label="Top signal" />}</b><span>Tap for the breakdown</span></span>
            <Gauge size={18} />
          </button>
          {pop && (
            <div className="ifc-pop" role="dialog" aria-label="CIPX Score breakdown">
              <h5>CIPX Score: {score.total}/100</h5>
              <p>Five parameters, 20 points each, scored on this signal's content. Signals above 90 earn a yellow star.</p>
              <ul>{score.parts.map((p) => (
                <li key={p.key}><div><span>{p.label}</span><span>{p.points}/{p.max}</span></div><div className="ifc-bar"><i style={{ width: `${(p.points / p.max) * 100}%` }} /></div><p>{p.why}</p></li>
              ))}</ul>
            </div>
          )}
          <a href={href} className="ifc-cta" tabIndex={flipped ? 0 : -1}>Open Signal Page <ArrowRight size={17} /></a>
        </article>
      </div>
    </div>
  );
}

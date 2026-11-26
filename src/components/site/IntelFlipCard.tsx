import { useState } from "react";
import { Radio, Star, X } from "lucide-react";
import { cipxScore } from "@/lib/cipx-score";
import { splitSummary, stripSourceStamp } from "@/lib/summary-cap";
import { Button } from "@/components/ui/button";

type Item = { id: string; url: string; title: string; description: string | null; host: string | null; source_type: string; published_at: string | null; fetched_at: string | null };

const firstSentences = (s: string | null) => {
  const t = (s || "").replace(/\s+/g, " ").trim();
  const m = t.match(/^(.{40,260}?[.!?])(\s|$)/);
  return m?.[1] ?? t.slice(0, 240);
};

const fmt = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", month: "2-digit", day: "2-digit", year: "numeric" });
const stamp = (iso: string | null) => {
  if (!iso) return "";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : fmt.format(d);
};

/** Signal card: front = summary + CIPX Score; flipping the score shows its breakdown. */
export function IntelFlipCard({ i, kind, onExpand, researchStyle = false }: { i: Item; kind: string; when: string; onExpand: () => void; researchStyle?: boolean }) {
  const [flipped, setFlipped] = useState(false);
  const score = cipxScore(i);
  const sum = splitSummary(i.title, firstSentences(stripSourceStamp(i.description)));
  const head = (
    <div className="ifc-head">
      <div className="ifc-prize" style={{ margin: 0 }}><Radio size={20} /><div><b>{kind} Signal</b></div></div>
      <span className="ifc-date">{stamp(i.published_at || i.fetched_at)}</span>
    </div>
  );
  return (
    <div className={`ifc intel-card-flip${flipped ? " flipped" : ""}`}>
      <div className="ifc-inner">
        <article className={`ifc-face ifc-front${researchStyle ? " site-card" : ""}`} aria-hidden={flipped}>
          {head}
          {researchStyle ? <><h3>{i.title}</h3><p className="ifc-research-summary">{sum.body}</p></> : <p className="ifc-sum"><b>{sum.title}.</b> {sum.body}</p>}
          <button type="button" className="ifc-score" onClick={() => setFlipped(true)} aria-label="Show CIPX Score breakdown" tabIndex={flipped ? -1 : 0}>
            <span className="ifc-score-l"><b>CIPX</b></span>
            <span className="ifc-score-n">{score.total}<small>/100</small></span>
            {score.star && <Star size={16} className="ifc-star" aria-label="Top signal" />}
          </button>
          <Button variant="outline" className="ifc-cta" onClick={onExpand} tabIndex={flipped ? -1 : 0}><Radio size={22} /> {kind}</Button>
        </article>
        <article className={`ifc-face ifc-back${researchStyle ? " site-card" : ""}`} aria-hidden={!flipped}>
          <div className="ifc-back-h">
            <h5>CIPX Score: {score.total}/100 {score.star && <Star size={14} className="ifc-star" />}</h5>
            <button type="button" className="ifc-flip" onClick={() => setFlipped(false)} aria-label="Back to signal" tabIndex={flipped ? 0 : -1}><X size={16} /></button>
          </div>
          <div className="ifc-pop ifc-breakdown">
            <p>Five parameters, 20 points each. Signals above 90 earn a star.</p>
            <ul>{score.parts.map((p) => (
              <li key={p.key}><div><span>{p.label}</span><span className="ifc-bar"><i style={{ width: `${(p.points / p.max) * 100}%` }} /></span><span>{p.points}/{p.max}</span></div><p>{p.why}</p></li>
            ))}</ul>
          </div>
          <Button variant="outline" className="ifc-cta" onClick={onExpand} tabIndex={flipped ? 0 : -1}><Radio size={22} /> {kind}</Button>
        </article>
      </div>
    </div>
  );
}

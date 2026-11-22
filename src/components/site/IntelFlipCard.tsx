import { useState } from "react";
import { ArrowRight, Calendar, Globe, Maximize2, RefreshCw, Radio } from "lucide-react";

type Item = { id: string; url: string; title: string; description: string | null; host: string | null; source_type: string; published_at: string | null; fetched_at: string | null };

/** Rewards-style flip card for the Intelligence grid: front = story, back = signal data + link to the signal page. */
export function IntelFlipCard({ i, kind, when, href, onExpand }: { i: Item; kind: string; when: string; href: string; onExpand: () => void }) {
  const [flipped, setFlipped] = useState(false);
  const host = i.host || "canton.w3ai.io";
  const flip = <button type="button" className="ifc-flip" onClick={() => setFlipped((v) => !v)} aria-label={flipped ? "Show signal" : "Show signal details"} title={flipped ? "Back" : "Signal details"}><RefreshCw size={16} /></button>;
  return (
    <div className={`ifc intel-card-flip${flipped ? " flipped" : ""}`}>
      <div className="ifc-inner">
        <article className="ifc-face ifc-front" aria-hidden={flipped}>
          <div className="ifc-head">
            <div className="ifc-logo">{host.replace(/^www\./, "")[0]?.toUpperCase()}</div>
            <div className="ifc-co"><b>{host.replace(/^www\./, "")}</b><span>Canton Signals</span></div>
            <span className="ifc-badge">{kind}</span>
          </div>
          <div className="intel-story"><h4><a href={href} className="ifc-title">{i.title}</a></h4><p>{i.description}</p></div>
          <div className="ifc-meta">
            <span><Calendar size={14} /> {when || "Undated"}</span>
            <button type="button" className="ifc-x" onClick={onExpand} aria-label={`Expand: ${i.title}`} title="Read full article"><Maximize2 size={15} /></button>
          </div>
          <button type="button" className="ifc-cta" onClick={() => setFlipped(true)}>Signal Summary <ArrowRight size={17} /></button>
        </article>
        <article className="ifc-face ifc-back" aria-hidden={!flipped}>
          <div className="ifc-head"><div className="ifc-co"><span className="ifc-eyebrow">Signal Details</span><b>{host.replace(/^www\./, "")}</b></div>{flip}</div>
          <div className="ifc-prize"><Radio size={20} /><div><b>{kind} signal</b><span>{when || "Undated"}</span></div></div>
          <div className="ifc-body"><h5>Summary</h5><p>{i.description || i.title}</p></div>
          <dl className="ifc-dl">
            <div><dt>Signal Source</dt><dd>{kind}</dd></div>
            <div><dt>Publisher</dt><dd>{host}</dd></div>
            <div><dt>Published</dt><dd>{when || "—"}</dd></div>
            <div><dt>Original</dt><dd>{i.url ? <a href={i.url} target="_blank" rel="noopener noreferrer"><Globe size={12} /> Source page</a> : "—"}</dd></div>
          </dl>
          <a href={href} className="ifc-cta" tabIndex={flipped ? 0 : -1}>Open Signal Page <ArrowRight size={17} /></a>
        </article>
      </div>
    </div>
  );
}

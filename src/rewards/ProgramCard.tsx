import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, BarChart3, Bookmark, Calendar, Gift, RefreshCw, Star, Users } from "lucide-react";
import { LogoImage } from "@/components/LogoImage";
import { officialUrl, tokenFor, type Program } from "./programs";

export function ProgramCard({ p, saved, onToggle }: { p: Program; saved: boolean; onToggle: () => void }) {
  const [flipped, setFlipped] = useState(false);
  const href = officialUrl(p); const external = href.startsWith("http");
  const badge = p.featured ? "Featured" : p.category;
  const flip = (
    <button className="rwc-flip" onClick={() => setFlipped((v) => !v)} aria-label={flipped ? "Show program front" : "Show reward summary"} title={flipped ? "Back" : "Reward summary"}><RefreshCw size={16} /></button>
  );
  const cta = external
    ? <a href={href} target="_blank" rel="noopener noreferrer" className="rwc-cta">Go to Rewards Program <ArrowRight size={17} /></a>
    : <a href={href} className="rwc-cta">Go to Rewards Program <ArrowRight size={17} /></a>;
  return (
    <div className={`rwc${flipped ? " flipped" : ""}`}>
      <div className="rwc-inner">
        <article className="rwc-face rwc-front" aria-hidden={flipped}>
          <div className="rwc-head">
            <div className="rwc-logo">{p.logo ? <LogoImage src={p.logo} alt="" width={48} height={48} /> : <span>{p.company[0]}</span>}</div>
            <div className="rwc-co"><b>{p.company}</b><span>Canton Ecosystem</span></div>
            <span className={`rwc-badge${p.featured ? " feat" : ""}`}>{p.featured && <Star size={12} fill="currentColor" />}{badge}</span>
          </div>
          <Link to="/rewards/$programId" params={{ programId: p.id }} className="rwc-title">{p.title}</Link>
          <p className="rwc-sum">{p.about}</p>
          <div className="rwc-chips">
            <span className="rwc-chip rew"><Gift size={15} /> {p.reward}</span>
            <span className="rwc-chip"><BarChart3 size={15} /> {p.difficulty}</span>
            {(() => { const t = tokenFor(p); return t ? <a className="rwc-chip rwc-token" href={`/app/asset/${t.id}`} title={`${t.symbol} live pricing`}>${t.symbol} price</a> : null; })()}
          </div>
          <div className="rwc-meta">
            <span><Calendar size={15} /> {p.dates ?? "Ongoing"}</span>
            <span className={`rwc-status s-${p.status.replace(/\s/g, "").toLowerCase()}`}>{p.status}</span>
          </div>
          <div className="rwc-bar"><i style={{ width: `${Math.min(100, Math.round(p.participants / 800))}%` }} /></div>
          <div className="rwc-meta sm"><span><Users size={14} /> {p.participants.toLocaleString()} participants</span>
            <button className={`rwc-bm${saved ? " on" : ""}`} onClick={onToggle} aria-label={saved ? "Remove from watchlist" : "Add to watchlist"}><Bookmark size={16} fill={saved ? "currentColor" : "none"} /></button></div>
          <button type="button" className="rwc-cta" onClick={() => setFlipped(true)}>Rewards Program Summary <ArrowRight size={17} /></button>
        </article>
        <article className="rwc-face rwc-back" aria-hidden={!flipped}>
          <div className="rwc-head"><div className="rwc-co"><span className="rwc-eyebrow">Reward Summary</span><b>{p.company}</b></div>{flip}</div>
          <div className="rwc-prize"><Gift size={20} /><div><b>{p.reward}</b>{p.rewardUsd && <span>≈ {p.rewardUsd}</span>}</div></div>
          <div className="rwc-back-body">
            <h4>How to earn</h4>
            <p>{p.howTo || "Complete the campaign tasks on the company's official page to qualify for the reward."}</p>
          </div>
          <dl className="rwc-dl">
            <div><dt>Type</dt><dd>{p.category}</dd></div><div><dt>Difficulty</dt><dd>{p.difficulty}</dd></div>
            <div><dt>Window</dt><dd>{p.dates ?? "Ongoing"}</dd></div><div><dt>Status</dt><dd>{p.status}</dd></div>
          </dl>
          {cta}
        </article>
      </div>
    </div>
  );
}

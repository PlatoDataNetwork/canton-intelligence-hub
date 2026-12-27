import { useState } from "react";
import { BarChart3, Bookmark, Heart, Layers, Megaphone, MessageCircle, Repeat2, Star, Users } from "lucide-react";
import { LogoImage } from "@/components/LogoImage";
import { POSTURES, type BrandAccount } from "./social-pulse";
import "@/rewards/rewards.css";
import "@/registry-card/registry-card.css";
import "./social-pulse.css";

const n = (v: number | undefined | null) => (typeof v === "number" ? v.toLocaleString("en-US") : "—");
const pct = (v: number) => `${(v * 100).toFixed(2)}%`;
const hostOf = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return u; } };

function Avatar({ a }: { a: BrandAccount }) {
  const [bad, setBad] = useState(false);
  const src = a.live?.avatar?.replace("_normal", "_400x400") || a.companies[0]?.logo;
  return src && !bad
    ? <LogoImage src={src} alt="" width={48} height={48} loading="lazy" onError={() => setBad(true)} />
    : <span>{(a.companies[0]?.name ?? a.handle)[0]!.toUpperCase()}</span>;
}

/** The X icon, so a card says which network it is without reading the label. */
const XMark = ({ size = 15 }: { size?: number }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="currentColor" aria-hidden="true">
    <path d="M18.9 2H22l-7 8 8.2 12H17l-5-7.3L6.3 22H3.2l7.5-8.6L3 2h6.3l4.5 6.7L18.9 2Zm-1.1 18h1.7L8.3 4H6.5l11.3 16Z" />
  </svg>
);

/**
 * One brand's X account, in the Registry card's layout and classes so the two directories read as
 * one system. The front shows X presence; the back explains the existing Pulse percentile.
 *
 * A tracked account carries real X figures. An untracked account shows presence and directory
 * evidence instead — never a hand-entered audience number.
 */
export function SocialAccountCard({ a, flipped, onFlip, saved, onSave, onPosture, postureOn }: {
  a: BrandAccount; flipped: boolean; onFlip: () => void; saved: boolean; onSave: () => void;
  onPosture: () => void; postureOn: boolean;
}) {
  const live = a.live && !a.live.error ? a.live : undefined;
  const primary = a.companies[0];
  const developer = a.developers?.[0];
  const developerOnly = !!developer && !primary;
  const url = `https://x.com/${a.handle}`;
  const posture = POSTURES[a.posture];
  const rate = live?.metrics.impressions ? live.metrics.engagements / live.metrics.impressions : 0;
  // The bar reads the one number the card can defend: engagement rate when tracked, else the pulse percentile.
  const bar = live?.metrics.impressions ? Math.min(100, Math.round(rate * 1000)) : a.pulse;
  const facts: Array<[string, string]> = live
    ? [["Followers", n(live.followers)], ["Posts on X", n(live.postCount)], ["Likes in sample", n(live.metrics.likes)], ["Reposts", n(live.metrics.reposts)]]
    : developerOnly ? [["Developer scope", developer.scope === "canton_core" ? "Canton core" : developer.scope], ["GitHub", developer.login || "Not recorded"], ["Organization", developer.organizations[0] || "Not recorded"], ["X metrics", "Not collected"]] : [["Companies", n(a.companies.length)], ["Public code", a.code ? "Linked" : "None linked"], ["Indexed news", a.news ? n(a.news) : "None yet"], ["Relationships", n(a.relationships)]];
  const breakdown = a.pulseBreakdown;
  const stop = (e: React.SyntheticEvent) => e.stopPropagation();
  const flipIcon = (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M17 2l4 4-4 4" /><path d="M3 11V9a4 4 0 0 1 4-4h14" /><path d="M7 22l-4-4 4-4" /><path d="M21 13v2a4 4 0 0 1-4 4H3" />
    </svg>
  );
  const actions = (active: boolean) => (
    <div className="rwc-row">
      <button type="button" className="rwc-cta" onClick={onFlip} tabIndex={active ? 0 : -1} aria-label={flipped ? `Show @${a.handle} summary` : `Show @${a.handle} Pulse breakdown`}>
        {flipped ? "Summary" : "Social Pulse"} <BarChart3 size={17} />
      </button>
      <a className="rwc-agent" href={url} target="_blank" rel="noopener noreferrer" aria-label={`Open @${a.handle} on X`} tabIndex={active ? 0 : -1}><XMark size={16} /> Profile</a>
    </div>
  );
  return (
    <div className={`rwc sp-account${flipped ? " flipped" : ""}`}>
      <div className="rwc-inner">
        <article className="rwc-face rwc-front" aria-hidden={flipped} inert={flipped}>
          <div className="rwc-icons">
            <span className={`rwc-badge${a.owned ? " feat" : ""}`}>{a.owned && <Star size={12} fill="currentColor" />}{a.owned ? "Owned brand" : live ? "Tracked" : developerOnly ? "Developer" : developer ? "Company + Developer" : "Directory listed"}</span>
            <div className="pc-icons">
              <a className="pc-icon" href={url} target="_blank" rel="noopener noreferrer" aria-label={`@${a.handle} on X`} title={`Open @${a.handle} on X`} onClick={stop}><XMark size={14} /></a>
              <button type="button" className="pc-flip" aria-label={`Flip the @${a.handle} card`} title={flipped ? "Show the summary" : "Show the Pulse breakdown"} onClick={(e) => { stop(e); onFlip(); }}>{flipIcon}</button>
            </div>
          </div>
          <div className="rwc-head">
            <div className="rwc-logo"><Avatar a={a} /></div>
            <div className="rwc-co">
              <a className="rwc-name" href={url} target="_blank" rel="noopener noreferrer" tabIndex={flipped ? -1 : 0}><b>@{a.handle}</b></a>
              <span>{live?.name || primary?.name || developer?.name || "Unlisted brand"}</span>
            </div>
          </div>
          <div className="rwc-chips">
            <button type="button" className={`rwc-chip rew sp-chip-btn${postureOn ? " on" : ""}`} aria-pressed={postureOn} title={posture[1]} onClick={onPosture}><Layers size={15} /> {posture[0]}</button>
            <button type="button" onClick={onFlip} className="rwc-chip sp-chip-btn" aria-label={`Show @${a.handle} score breakdown`} title={live ? `${pct(rate)} engagement rate across the loaded post sample` : "Percentile against every other directory account on channel breadth, indexed news and relationships"}>
              <BarChart3 size={15} /> {live ? `${pct(rate)} eng.` : breakdown ? `Pulse ${a.pulse}` : "Presence only"}
            </button>
          </div>
          <dl className="rwc-facts">{facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd title={v}>{v}</dd></div>)}</dl>
          <div className="rwc-meta">
            <span><Users size={15} /> {live ? `${n(live.followers)} followers` : developerOnly ? `${a.developers!.length} developer${a.developers!.length === 1 ? "" : "s"}` : `${a.companies.length || 1} compan${a.companies.length === 1 ? "y" : "ies"}`}</span>
            <span className={`rwc-status ${live ? "s-active" : "s-ended"}`}>{live ? `${n(live.posts.length)} posts read` : "Presence only"}</span>
          </div>
          <div className="rwc-bar" title={live ? `${pct(rate)} engagement rate` : `Pulse percentile ${a.pulse} of 100`}><i style={{ width: `${Math.max(bar ? 4 : 0, bar)}%` }} /></div>
          <div className="rwc-meta sm">
            <span>{live
              ? <><Heart size={14} /> {n(live.metrics.likes)} · <Repeat2 size={14} /> {n(live.metrics.reposts)} · <MessageCircle size={14} /> {n(live.metrics.replies)}</>
              : <><Megaphone size={14} /> Metrics need an X read for this account</>}</span>
            <button type="button" className={`rwc-bm${saved ? " on" : ""}`} onClick={onSave} aria-label={saved ? "Remove from the watchlist" : "Add to the watchlist"}><Bookmark size={16} fill={saved ? "currentColor" : "none"} /></button>
          </div>
          {actions(!flipped)}
        </article>
        <article className="rwc-face rwc-back" aria-hidden={!flipped} inert={!flipped}>
          <div className="rwc-head">
            <div className="rwc-co"><span className="rwc-eyebrow">Pulse breakdown</span><b>@{a.handle}</b></div>
            <button type="button" className="pc-flip rwc-backflip" onClick={onFlip} aria-label={`Flip the @${a.handle} card back`} title="Show the summary" tabIndex={flipped ? 0 : -1}>{flipIcon}</button>
          </div>
          {breakdown ? <>
            <div className="sp-score-total"><b>{a.pulse}<small>/100</small></b><span>Directory evidence percentile</span></div>
            <dl className="sp-score-axes">
              {([
                ["Channel breadth", a.channels.length, breakdown.channels],
                ["Indexed news", a.news, breakdown.news],
                ["Relationships", a.relationships, breakdown.relationships],
              ] as const).map(([label, count, score]) => <div key={label}>
                <dt>{label}<small>{n(count)} recorded · equal weight</small></dt>
                <dd>{score}<small>/100</small></dd>
                <i><span style={{ width: `${score}%` }} /></i>
              </div>)}
            </dl>
            <p className="sp-score-formula">({breakdown.channels} + {breakdown.news} + {breakdown.relationships}) ÷ 3 = {a.pulse} (rounded)</p>
            <p className="sp-note">Compared with {n(breakdown.population)} directory X accounts, including ties at half weight. A public-evidence ranking—not an X audience or engagement score.</p>
          </> : <>
            <div className="sp-score-total"><b>—</b><span>Not ranked in the directory</span></div>
            <p className="sp-note">{developerOnly ? "Developer X presence comes from the public developer directory. Company news and relationship evidence are not comparable, so no developer Pulse score is assigned. X metrics appear only when this account is tracked." : "This tracked brand has no directory record to compare. X engagement and followers are shown on the summary, not substituted for a Pulse score."}</p>
          </>}
          {actions(flipped)}
        </article>
      </div>
    </div>
  );
}

export { hostOf };

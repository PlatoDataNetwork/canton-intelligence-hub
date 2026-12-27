import { useState } from "react";
import { BarChart3, Bookmark, Layers, Star } from "lucide-react";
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
export function SocialAccountCard({ a, flipped, onFlip, saved, onSave, onPosture, postureOn, deskStats }: {
  a: BrandAccount; flipped: boolean; onFlip: () => void; saved: boolean; onSave: () => void;
  onPosture: () => void; postureOn: boolean;
  /** Live platform figures, passed only for the desk that publishes this page. */
  deskStats?: Array<[string, string]> | undefined;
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
  // This desk's own card leads with what it publishes, not with its follower count.
  const facts: Array<[string, string]> = deskStats?.length ? deskStats : live
    ? [["Followers", n(live.followers)], ["Posts on X", n(live.postCount)], ["Likes in sample", n(live.metrics.likes)], ["Reposts", n(live.metrics.reposts)]]
    : developerOnly ? [["Developer scope", developer.scope === "canton_core" ? "Canton core" : developer.scope], ["GitHub", developer.login || "Not recorded"], ["Organization", developer.organizations[0] || "Not recorded"], ["X metrics", "Not collected"]] : [["Public code", a.code ? "Linked" : "None linked"], ["Indexed news", a.news ? n(a.news) : "None yet"]];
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
            <span className={`rwc-badge${a.owned ? " feat" : ""}`}>{a.owned && <Star size={12} fill="currentColor" />}{deskStats?.length ? "This desk" : a.owned ? "Owned brand" : live ? "Tracked" : developerOnly ? "Developer" : developer ? "Company + Developer" : "Directory listed"}</span>
            <div className="pc-icons sp-card-controls">
              <a className="pc-icon" href={url} target="_blank" rel="noopener noreferrer" aria-label={`@${a.handle} on X`} title={`Open @${a.handle} on X`} onClick={stop}><XMark size={14} /></a>
              <button type="button" className={`rwc-bm${saved ? " on" : ""}`} onClick={onSave} aria-label={saved ? "Remove from the watchlist" : "Add to the watchlist"}><Bookmark size={14} fill={saved ? "currentColor" : "none"} /></button>
              <button type="button" className="pc-flip sp-card-flip" aria-label={`Flip the @${a.handle} card`} title={flipped ? "Show the summary" : "Show the Pulse breakdown"} onClick={(e) => { stop(e); onFlip(); }}>{flipIcon}</button>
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
            <span className={`rwc-status ${live ? "s-active" : "s-ended"}`}>{live ? `${n(live.posts.length)} posts read` : "Presence only"}</span>
            {deskStats?.length ? <span className="sp-pinned-note">Pinned first — we publish this page</span> : null}
          </div>
          <div className="rwc-bar" title={live ? `${pct(rate)} engagement rate` : breakdown ? `Pulse percentile ${a.pulse} of 100` : "Presence only"}><i style={{ width: `${Math.max(bar ? 4 : 0, bar)}%` }} /></div>
          {actions(!flipped)}
        </article>
        <article className="rwc-face rwc-back" aria-hidden={!flipped} inert={!flipped}>
          <div className="rwc-head">
            <div className="rwc-co"><span className="rwc-eyebrow">Pulse breakdown</span><b>@{a.handle}</b></div>
            <button type="button" className="pc-flip sp-card-flip" onClick={onFlip} aria-label={`Flip the @${a.handle} card back`} title="Show the summary" tabIndex={flipped ? 0 : -1}>{flipIcon}</button>
          </div>
          {breakdown ? <>
            <div className="sp-score-total"><b>{a.pulse}<small>/100</small></b><span>Directory evidence percentile</span></div>
            <dl className="sp-score-axes">
              {([
                ["Channel breadth", a.channels.length, breakdown.channels],
                ["Indexed news", a.news, breakdown.news],
              ] as const).map(([label, count, score]) => <div key={label}>
                <dt>{label}<small>{n(count)} recorded · equal weight</small></dt>
                <dd>{score}<small>/100</small></dd>
                <i><span style={{ width: `${score}%` }} /></i>
              </div>)}
            </dl>
            <p className="sp-score-formula">({breakdown.channels} + {breakdown.news} + {breakdown.relationships}) ÷ 3 = {a.pulse} (rounded)</p>
            <p className="sp-note">Company evidence percentile across {n(breakdown.population)} accounts. Three equally weighted inputs; not an X audience score.</p>
          </> : <>
            <div className="sp-score-total"><b>—</b><span>Not ranked in the directory</span></div>
            <p className="sp-note">{developerOnly ? "Recorded developer X profile. No comparable company Pulse score; audience metrics appear only when tracked." : "No comparable company directory record. Tracked X metrics do not substitute for a Pulse score."}</p>
          </>}
          {actions(flipped)}
        </article>
      </div>
    </div>
  );
}

export { hostOf };

import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, BarChart3, Bookmark, Heart, Layers, Link2, Megaphone, MessageCircle, Repeat2, Star, Users } from "lucide-react";
import { LogoImage } from "@/components/LogoImage";
import { projectHref } from "@/site/registry-site";
import { POSTURES, linkHosts, platformLabel, type BrandAccount } from "./social-pulse";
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
 * one system. The front shows what we pulled; the back shows the extractions behind it.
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
  const url = `https://x.com/${a.handle}`;
  const posture = POSTURES[a.posture];
  const desc = live?.description?.trim() || primary?.blurb?.trim() || posture[1];
  const rate = live?.metrics.impressions ? live.metrics.engagements / live.metrics.impressions : 0;
  // The bar reads the one number the card can defend: engagement rate when tracked, else the pulse percentile.
  const bar = live?.metrics.impressions ? Math.min(100, Math.round(rate * 1000)) : a.pulse;
  const facts: Array<[string, string]> = live
    ? [["Followers", n(live.followers)], ["Posts on X", n(live.postCount)], ["Likes in sample", n(live.metrics.likes)], ["Reposts", n(live.metrics.reposts)]]
    : [["Companies", n(a.companies.length)], ["Channels", `${a.channels.length} of ${8}`], ["Indexed news", a.news ? n(a.news) : "None yet"], ["Relationships", n(a.relationships)]];
  const hosts = linkHosts(live?.entities.links ?? []).slice(0, 4);
  const stop = (e: React.SyntheticEvent) => e.stopPropagation();
  const flipIcon = (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M17 2l4 4-4 4" /><path d="M3 11V9a4 4 0 0 1 4-4h14" /><path d="M7 22l-4-4 4-4" /><path d="M21 13v2a4 4 0 0 1-4 4H3" />
    </svg>
  );
  const actions = (active: boolean) => (
    <div className="rwc-row">
      {primary
        ? <Link to={projectHref(primary.id) as "/"} search={{ tab: "social" }} className="rwc-cta" tabIndex={active ? 0 : -1}>Social Pulse <ArrowRight size={17} /></Link>
        : <a className="rwc-cta" href={url} target="_blank" rel="noopener noreferrer" tabIndex={active ? 0 : -1}>Open on X <ArrowRight size={17} /></a>}
      <a className="rwc-agent" href={url} target="_blank" rel="noopener noreferrer" aria-label={`Open @${a.handle} on X`} tabIndex={active ? 0 : -1}><XMark size={16} /> Profile</a>
    </div>
  );
  return (
    <div className={`rwc${flipped ? " flipped" : ""}`}>
      <div className="rwc-inner">
        <article className="rwc-face rwc-front" aria-hidden={flipped}>
          <div className="rwc-icons">
            <span className={`rwc-badge${a.owned ? " feat" : ""}`}>{a.owned && <Star size={12} fill="currentColor" />}{a.owned ? "Owned brand" : live ? "Tracked" : "Directory listed"}</span>
            <div className="pc-icons">
              <a className="pc-icon" href={url} target="_blank" rel="noopener noreferrer" aria-label={`@${a.handle} on X`} title={`Open @${a.handle} on X`} onClick={stop}><XMark size={14} /></a>
              <button type="button" className="pc-flip" aria-label={`Flip the @${a.handle} card`} title={flipped ? "Show the summary" : "Show the extractions"} onClick={(e) => { stop(e); onFlip(); }}>{flipIcon}</button>
            </div>
          </div>
          <div className="rwc-head">
            <div className="rwc-logo"><Avatar a={a} /></div>
            <div className="rwc-co">
              <a className="rwc-name" href={url} target="_blank" rel="noopener noreferrer" tabIndex={flipped ? -1 : 0}><b>@{a.handle}</b></a>
              <span>{live?.name || primary?.name || "Unlisted brand"}</span>
            </div>
          </div>
          <p className="rwc-sum">{desc}</p>
          <div className="rwc-chips">
            <button type="button" className={`rwc-chip rew sp-chip-btn${postureOn ? " on" : ""}`} aria-pressed={postureOn} title={posture[1]} onClick={onPosture}><Layers size={15} /> {posture[0]}</button>
            <span className="rwc-chip" title={live ? `${pct(rate)} engagement rate across the loaded post sample` : "Percentile against every other directory account on channel breadth, indexed news and relationships"}>
              <BarChart3 size={15} /> {live ? `${pct(rate)} eng.` : `Pulse ${a.pulse}`}
            </span>
          </div>
          {a.channels.length > 0 && <div className="rwc-tags">{a.channels.map((c) => <span key={c}>{platformLabel(c)}</span>)}</div>}
          <dl className="rwc-facts">{facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd title={v}>{v}</dd></div>)}</dl>
          <div className="rwc-meta">
            <span><Users size={15} /> {live ? `${n(live.followers)} followers` : `${a.companies.length || 1} compan${a.companies.length === 1 ? "y" : "ies"}`}</span>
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
        <article className="rwc-face rwc-back" aria-hidden={!flipped}>
          <div className="rwc-head">
            <div className="rwc-co"><span className="rwc-eyebrow">{live ? "Extractions" : "Directory record"}</span><b>@{a.handle}</b></div>
            <button type="button" className="pc-flip rwc-backflip" onClick={onFlip} aria-label={`Flip the @${a.handle} card back`} title="Show the summary" tabIndex={flipped ? 0 : -1}>{flipIcon}</button>
          </div>
          {live ? (
            <>
              <div className="rwc-prize"><Link2 size={20} /><div><b>{n(live.entities.links.length)} links · {n(live.entities.hashtags.length)} hashtags</b><span>{n(live.entities.mentions.length)} accounts mentioned across {n(live.posts.length)} posts</span></div></div>
              <div className="rwc-back-body">
                <h4>Points its audience at</h4>
                {hosts.length ? <ul className="sp-hosts">{hosts.map((h) => <li key={h.host}><span>{h.host}</span><b>{h.count}</b></li>)}</ul> : <p>No outbound links in the loaded posts.</p>}
                {live.entities.hashtags.length > 0 && <div className="rwc-tags sp-back-tags">{live.entities.hashtags.slice(0, 8).map((t) => <span key={t}>{t}</span>)}</div>}
              </div>
              <dl className="rwc-dl">
                <div><dt>Impressions</dt><dd>{n(live.metrics.impressions)}</dd></div>
                <div><dt>Engagements</dt><dd>{n(live.metrics.engagements)}</dd></div>
                <div><dt>Bookmarks</dt><dd>{n(live.metrics.bookmarks)}</dd></div>
                <div><dt>Quotes</dt><dd>{n(live.metrics.quotes)}</dd></div>
                <div><dt>Link clicks</dt><dd>{live.metrics.linkClicks == null ? "Not returned" : n(live.metrics.linkClicks)}</dd></div>
                <div><dt>Profile clicks</dt><dd>{live.metrics.profileClicks == null ? "Not returned" : n(live.metrics.profileClicks)}</dd></div>
              </dl>
            </>
          ) : (
            <>
              <div className="rwc-prize"><Layers size={20} /><div><b>{posture[0]}</b><span>{a.channels.length} channel{a.channels.length === 1 ? "" : "s"} published{a.news ? ` · ${a.news} indexed news` : ""}</span></div></div>
              <div className="rwc-back-body">
                <h4>Listed by</h4>
                {a.companies.length
                  ? <ul className="sp-hosts">{a.companies.slice(0, 6).map((c) => <li key={c.id}><Link to={projectHref(c.id) as "/"} search={{ tab: "social" }}>{c.name}</Link><b>{c.focus || ""}</b></li>)}</ul>
                  : <p>No registry company publishes this handle.</p>}
                <p className="sp-note">{a.live?.error
                  ? `X did not return this account: ${a.live.error}`
                  : "This account is identified from a directory link, not read from X. Likes, reposts and impressions need a metered X API read."}</p>
              </div>
              <dl className="rwc-dl">
                <div><dt>Handle</dt><dd><a href={url} target="_blank" rel="noopener noreferrer">@{a.handle}</a></dd></div>
                <div><dt>Pulse percentile</dt><dd>{a.pulse}</dd></div>
                <div><dt>Public code</dt><dd>{a.code ? "Linked" : "None linked"}</dd></div>
                <div><dt>Channels</dt><dd>{a.channels.map(platformLabel).join(", ") || "None"}</dd></div>
              </dl>
            </>
          )}
          {actions(flipped)}
        </article>
      </div>
    </div>
  );
}

export { hostOf };

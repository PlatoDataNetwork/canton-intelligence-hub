import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowRight, BarChart3, Bookmark, Bot, GitCommit, Globe, Layers, ShieldCheck, Star } from "lucide-react";
import { LogoImage } from "@/components/LogoImage";
import { ECOSYSTEM_LABEL, projectHref, tokenOf } from "@/site/registry-site";
import { STAGE_LABEL, VERIF, type Gh, type Project } from "@/components/dashboard/registry-data";
import "@/rewards/rewards.css";
import "./registry-card.css";

const hostOf = (u: string) => u.replace(/^https?:\/\/(www\.)?/, "").replace(/\/.*$/, "");

function Logo({ p }: { p: Project }) {
  const [bad, setBad] = useState(false);
  return p.logo && !bad ? <LogoImage src={p.logo} alt="" width={48} height={48} loading="lazy" onError={() => setBad(true)} /> : <span>{p.name[0]}</span>;
}

/* SHARED FILE: identical in every site's repo. Site-specific parts (project link, ecosystem name,
   token lookup) come from src/site/registry-site.ts; colours come from that site's rewards.css. */

/** Registry project card in the Rewards card layout: summary front, flip to a details back. */
export function RegistryCard({ p, g, icons, flipped, onFlip, saved, onSave, focusOn, onFocus, onAgent, tags }: {
  p: Project; g: Gh; icons: ReactNode; flipped: boolean; onFlip: () => void; saved: boolean; onSave: () => void;
  focusOn: boolean; onFocus: () => void; onAgent: () => void; tags: string[];
}) {
  const site = p.website || p.links.find((l) => l.type === "website")?.url;
  const ghUrl = p.links.find((l) => l.type === "github")?.url;
  const token = tokenOf(p.id);
  const verif = VERIF[p.verification]?.[0] ?? "Listed";
  const both = p.verification === "listed_by_both";
  const stage = STAGE_LABEL[p.adoption.stage] ?? "Listed";
  const desc = p.card?.blurb || p.tagline?.text || p.descriptions[0]?.text || "No description in the source directories.";
  const long = p.descriptions.map((d) => d.text).find((t) => t.length > desc.length) || desc;
  const commits = g.commits ?? 0;
  const bar = commits ? Math.max(4, Math.min(100, Math.round((Math.log1p(commits) / Math.log1p(3000)) * 100))) : 0;
  const last = g.last ? new Date(`${g.last}T00:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }) : null;
  // Site routes differ, so the project address comes from the site file as a plain path.
  const toProject = { to: projectHref(p.id) as "/" } as const;
  const facts: Array<[string, string]> = [
    ["Website", site ? hostOf(site) : "None listed"],
    ["Relationships", p.relationship_count.toLocaleString()],
    ["News", p.adoption.news_mentions ? p.adoption.news_mentions.toLocaleString() : "None yet"],
    ["Record", `${p.completeness}% complete`],
  ];
  // Back-face profile facts the front doesn't show; fitBack() shows as many rows as the space allows.
  const fact = (k: string) => p.facts[k]?.value?.trim() || "";
  const profile: Array<[string, string]> = ([
    ["Sector", p.focus || ""],
    ["Category", p.categories[0] || ""],
    ["Founded", fact("Founded")],
    ["Headquarters", fact("Headquarters")],
    ["Legal name", fact("Legal Name")],
    ["Team size", fact("Team Size")],
    ["Founders", fact("Founders")],
    ["Status", fact("Status") ? fact("Status")[0]!.toUpperCase() + fact("Status").slice(1) : ""],
    ["Roles", p.roles.filter((r) => !r.startsWith("Apps (")).join(", ")],
    ["Utilities", p.utilities.join(", ")],
    ["Chains", fact("Chains")],
    ["Geography", fact("Geography")],
    ["Market types", fact("Market Types")],
    ["Also known as", (p.aliases || []).map((a) => a.name).filter((a) => a !== p.name).join(", ")],
    ["Last commit", last ?? ""],
  ] as Array<[string, string]>).filter(([, v]) => v);
  const backRef = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const face = backRef.current;
    if (!face || typeof ResizeObserver === "undefined") return;
    const fit = () => fitBack(face);
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(face);
    return () => ro.disconnect();
  }, [p.id]);
  const actions = (active: boolean) => <div className="rwc-row">
    <Link {...toProject} className="rwc-cta" tabIndex={active ? 0 : -1}>Open Project <ArrowRight size={17} /></Link>
    <button type="button" className="rwc-agent" onClick={onAgent} aria-label={`Ask the Agent about ${p.name}`} tabIndex={active ? 0 : -1}><Bot size={17} /> Agent</button>
  </div>;
  return (
    <div className={`rwc${flipped ? " flipped" : ""}`}>
      <div className="rwc-inner">
        <article className="rwc-face rwc-front" aria-hidden={flipped}>
          <div className="rwc-icons"><span className={`rwc-badge${both ? " feat" : ""}`}>{both && <Star size={12} fill="currentColor" />}{both ? "Verified" : verif.replace(" directory", "").replace(" only", "")}</span>{icons}</div>
          <div className="rwc-head">
            <div className="rwc-logo"><Logo p={p} /></div>
            <div className="rwc-co"><Link {...toProject} className="rwc-name" tabIndex={flipped ? -1 : 0}><b>{p.name}</b></Link>
              {p.focus ? <button type="button" className="rwc-util" aria-pressed={focusOn} title={`Show only ${p.focus} projects`} onClick={onFocus}>{p.focus}</button> : <span>{ECOSYSTEM_LABEL}</span>}
            </div>
          </div>
          <Link {...toProject} className="rwc-sumlink" tabIndex={-1} aria-hidden="true"><p className="rwc-sum">{desc}</p></Link>
          <div className="rwc-chips">
            <span className="rwc-chip rew"><Layers size={15} /> {stage}</span>
            <span className="rwc-chip"><BarChart3 size={15} /> {g.repos ? `${g.score != null ? g.score.toFixed(1) : "—"} · ${g.repos} repos` : "No public code"}</span>
            {token && <a className="rwc-chip rwc-token" href={token.href} title={`${token.symbol} live pricing`}>${token.symbol} price</a>}
          </div>
          {tags.length > 0 && <div className="rwc-tags">{tags.map((t) => <span key={t}>{t}</span>)}</div>}
          <dl className="rwc-facts">{facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd title={v}>{v}</dd></div>)}</dl>
          <div className="rwc-meta">
            <span><ShieldCheck size={15} /> {verif}</span>
            <span title="Last commit" className={`rwc-status ${commits ? "s-active" : "s-ended"}`}>{last ?? "No commits"}</span>
          </div>
          <div className="rwc-bar" title={`${commits.toLocaleString()} commits in the last 12 months`}><i style={{ width: `${bar}%` }} /></div>
          <div className="rwc-meta sm"><span><GitCommit size={14} /> {commits ? `${commits.toLocaleString()} commits · ${g.contributors ?? 0} devs (12 mo)` : "No public commits yet"}</span>
            <button type="button" className={`rwc-bm${saved ? " on" : ""}`} onClick={onSave} aria-label={saved ? "Remove from watchlist" : "Add to watchlist"}><Bookmark size={16} fill={saved ? "currentColor" : "none"} /></button></div>
          {actions(!flipped)}
        </article>
        <article ref={backRef} className="rwc-face rwc-back" aria-hidden={!flipped}>
          <div className="rwc-head"><div className="rwc-co"><span className="rwc-eyebrow">Project Summary</span><b>{p.name}</b></div>
            {/* Same control, icon and spot as the front's flip icon, so it stays put when the card turns. */}
            <button type="button" className="pc-flip rwc-backflip" onClick={onFlip} aria-label={`Flip the ${p.name} card back`} title="Show the summary" tabIndex={flipped ? 0 : -1}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M17 2l4 4-4 4" /><path d="M3 11V9a4 4 0 0 1 4-4h14" /><path d="M7 22l-4-4 4-4" /><path d="M21 13v2a4 4 0 0 1-4 4H3" /></svg>
            </button></div>
          <div className="rwc-prize"><Layers size={20} /><div><b>{stage}</b><span>{p.relationship_count} relationships{p.adoption.news_mentions ? ` · ${p.adoption.news_mentions} news` : ""}</span></div></div>
          <div className="rwc-back-body"><h4>About</h4><p>{long}</p></div>
          {profile.length > 0 && <dl className="rwc-dl rwc-prof">{profile.map(([k, v]) => <div key={k}><dt>{k}</dt><dd title={v}>{v}</dd></div>)}</dl>}
          <dl className="rwc-dl">
            <div><dt>Public code</dt><dd>{g.repos ? `${g.repos} repos` : "None linked"}</dd></div>
            <div><dt>Commits (12 mo)</dt><dd>{commits.toLocaleString()}</dd></div>
            <div><dt>Website</dt><dd>{site ? <a href={site} target="_blank" rel="noopener noreferrer"><Globe size={12} /> {hostOf(site)}</a> : "None"}</dd></div>
            <div><dt>GitHub</dt><dd>{ghUrl ? <a href={ghUrl} target="_blank" rel="noopener noreferrer">{ghUrl.replace(/^https?:\/\/(www\.)?github\.com\//, "")}</a> : "None"}</dd></div>
          </dl>
          {actions(flipped)}
        </article>
      </div>
    </div>
  );
}

/**
 * Fill the back face to the front's height with no empty band: About gets up to 6 lines, profile
 * rows are dropped (two cells at a time) until everything fits, then About grows into any space left
 * and the remainder is shared between the sections.
 */
function fitBack(face: HTMLElement) {
  const body = face.querySelector<HTMLElement>(".rwc-back-body");
  const text = body?.querySelector<HTMLElement>("p");
  if (!body || !text) return;
  const cells = [...face.querySelectorAll<HTMLElement>(".rwc-prof > div")];
  const lh = parseFloat(getComputedStyle(text).lineHeight) || 21;
  const lines = (n: number) => { text.style.webkitLineClamp = String(n); text.style.maxHeight = `${n * lh}px`; };
  const over = () => face.scrollHeight - face.clientHeight > 0;
  body.style.flex = "none";
  face.style.justifyContent = "";
  cells.forEach((c) => { c.style.display = ""; c.style.gridColumn = ""; });
  lines(6);
  let shown = cells.length;
  while (over() && shown > 2) { shown -= 2; cells.slice(shown).forEach((c) => (c.style.display = "none")); }
  // An odd last cell takes the full row instead of leaving half of it empty.
  if (shown % 2 === 1) cells[shown - 1]!.style.gridColumn = "1 / -1";
  let n = 6;
  while (over() && n > 2) lines(--n);
  const lastEl = face.lastElementChild as HTMLElement | null;
  if (lastEl) {
    const free = face.getBoundingClientRect().bottom - parseFloat(getComputedStyle(face).paddingBottom) - lastEl.getBoundingClientRect().bottom;
    if (free >= lh) lines(n + Math.floor(free / lh));
  }
  // Whatever is left (under one line) is spread across the sections rather than pooled under About.
  face.style.justifyContent = "space-between";
}

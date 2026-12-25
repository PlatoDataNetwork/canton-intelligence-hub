import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { PageHeader } from "@/components/site/PageHeader";
import { githubLine, longDate, missingLine, type Briefing } from "./build";
import type { BriefingRow } from "./briefing.functions";
import "./briefings.css";

const INDEX = "/infiniti/signals/research/briefing" as const, ONE = "/infiniti/signals/research/briefing/$company" as const;

function Download({ b }: { b: Briefing }) {
  const [state, setState] = useState<"" | "busy" | "failed">("");
  const save = async () => { setState("busy"); try { const { briefingPdf } = await import("./pdf"); briefingPdf(b).pdf.save(`${b.slug}-canton-briefing.pdf`); setState(""); } catch { setState("failed"); } };
  return <div className="bf-actions"><button type="button" className="bf-btn main" onClick={() => void save()} disabled={state === "busy"}>{state === "busy" ? "Preparing PDF" : "Download PDF"}</button>
    <Link className="bf-btn" to={INDEX}>All briefings</Link><p role="status">{state === "failed" ? "The PDF could not be made. Try again." : ""}</p></div>;
}

export function BriefingPage({ b }: { b: Briefing }) {
  return <article className="bf">
    <PageHeader eyebrow={b.category} primary={b.name} secondary="Company briefing" lede={b.tagline} />
    <Download b={b} />
    <div className="bf-cols">
      <div className="bf-main">
        <section><h2>What it does</h2><p>{b.about.text}</p></section>
        <section><h2>On Canton</h2>{b.canton && <p>{b.canton}</p>}<p>{b.listing}</p></section>
        <section><h2>Canton news</h2>{b.stories.length ? <ul className="bf-news">{b.stories.map((s) => <li key={s.url}><a href={s.url} target="_blank" rel="noopener noreferrer">{s.title}</a><span>{[s.source, longDate(s.date)].filter(Boolean).join(", ")}</span></li>)}</ul> : <p>No Canton stories on file name this company in the headline.</p>}
          {b.storyTotal > b.stories.length && <p className="bf-note">The newest {b.stories.length} of {b.storyTotal} on file.</p>}</section>
        {b.peers.length > 0 && <section><h2>Named together with</h2><ul className="bf-peers">{b.peers.map((p) => <li key={p.name}>{p.slug ? <Link to={ONE} params={{ company: p.slug }}>{p.name}</Link> : p.name}</li>)}</ul><p className="bf-note">From shared coverage or shared ownership records. Not proof of a business relationship.</p></section>}
      </div>
      <aside className="bf-side" aria-label="Company details">
        {b.roles.length > 0 && <section><h2>Network roles</h2><ul>{b.roles.map((r) => <li key={r}>{r}</li>)}</ul></section>}
        {b.facts.length > 0 && <section><h2>Key facts</h2><dl>{b.facts.map((f) => <div key={f.label}><dt>{f.label}</dt><dd>{f.value}</dd></div>)}</dl></section>}
        {b.github && <section><h2>Public code</h2><p>{githubLine(b.github)}</p><a href={b.github.url} target="_blank" rel="noopener noreferrer">View on GitHub</a></section>}
        <section><h2>Links</h2><ul>{b.website && <li><a href={b.website} target="_blank" rel="noopener noreferrer">Company website</a></li>}<li><a href={`/registry/${encodeURIComponent(b.registryId)}`}>Full registry profile</a></li></ul></section>
        {b.missing.length > 0 && <p className="bf-note">{missingLine(b)}</p>}
      </aside>
    </div>
    <footer className="bf-foot">Sources: {b.sources.map((s, i) => <span key={s.url}>{i > 0 && ", "}<a href={s.url} target="_blank" rel="noopener noreferrer">{s.name}</a></span>)}{b.github && ", GitHub"}. Company profile checked {b.profileDate ? longDate(b.profileDate) : "date unknown"}. For information only, not investment advice.</footer>
  </article>;
}

export function BriefingIndex({ rows }: { rows: BriefingRow[] }) {
  const [q, setQ] = useState(""), [cat, setCat] = useState(""), find = q.trim().toLowerCase();
  const cats = [...new Set(rows.map((r) => r.category))].sort(), shown = rows.filter((r) => (!cat || r.category === cat) && (!find || `${r.name} ${r.line}`.toLowerCase().includes(find)));
  return <div className="bf">
    <PageHeader eyebrow="Research" primary="Company briefings" secondary={`${rows.length} Canton companies, one page each`} lede="What each company does, its role on Canton and its latest coverage, with a PDF to download." />
    <div className="bf-filter"><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a company" aria-label="Find a company" />
      <select value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Category"><option value="">All categories</option>{cats.map((c) => <option key={c}>{c}</option>)}</select><span role="status">{shown.length} of {rows.length}</span></div>
    {shown.length ? <ul className="bf-list">{shown.map((r) => <li key={r.slug}><Link to={ONE} params={{ company: r.slug }}><b>{r.name}</b><span>{r.line}</span><small>{r.category}</small></Link></li>)}</ul> : <p>No company matches. <button type="button" className="bf-text" onClick={() => { setQ(""); setCat(""); }}>Clear the search</button></p>}
    <p className="bf-foot">How the 100 were chosen: the companies in the site’s Power 25 come first. The rest score highest on directory listings, network roles, official Canton coverage, documented links and basic company facts. Products of a company already here are left out. The order is not a rating or a recommendation.</p>
  </div>;
}

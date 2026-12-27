import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { PageHeader } from "@/components/site/PageHeader";
import { githubLine, longDate, missingLine, type Briefing } from "./build";
import { CompanyWebResults, INDEX, Logo, ONE } from "./BriefingRail";
import "./briefings.css";

function Download({ b }: { b: Briefing }) {
  const [state, setState] = useState<"" | "busy" | "failed">("");
  const save = async () => { setState("busy"); try { const { briefingPdf } = await import("./pdf"); briefingPdf(b).pdf.save(`${b.slug}-canton-briefing.pdf`); setState(""); } catch { setState("failed"); } };
  return <div className="bf-actions"><button type="button" className="bf-btn main" onClick={() => void save()} disabled={state === "busy"}>{state === "busy" ? "Preparing PDF" : "Download PDF"}</button>
    <Link className="bf-btn" to={INDEX}>All briefings</Link><p role="status">{state === "failed" ? "The PDF could not be made. Try again." : ""}</p></div>;
}

/** The web results start at once beside the briefing on wide screens; below it, on narrow ones, only when the reader scrolls near. */
function WebColumn({ name }: { name: string }) {
  const ref = useRef<HTMLElement>(null), [near, setNear] = useState(false);
  useEffect(() => {
    const el = ref.current; if (!el || near) return;
    if (window.matchMedia("(min-width:1180px)").matches || !("IntersectionObserver" in window)) { setNear(true); return; }
    const io = new IntersectionObserver((hits) => { if (hits.some((h) => h.isIntersecting)) setNear(true); }, { root: el.closest(".ci-page"), rootMargin: "0px 0px 500px 0px" });
    io.observe(el); return () => io.disconnect();
  }, [near]);
  return <aside ref={ref} className="bf-web research-web-slot" data-no-print="" aria-label="Related web results">{near && <CompanyWebResults key={name} name={name} closeHref={INDEX} />}</aside>;
}

export function BriefingPage({ b }: { b: Briefing }) {
  return <article className="bf bf-one">
    <div className="bf-body">
      <div className="bf-top"><Logo src={b.logo} name={b.name} eager /><PageHeader eyebrow={b.category} primary={b.name} lede={b.tagline} /></div>
      <Download b={b} />
      <div className="bf-main">
        <section><h2>What it does</h2><p>{b.about.text}</p></section>
        <section><h2>On Canton</h2>{b.canton && <p>{b.canton}</p>}<p>{b.listing}</p></section>
        <div className="bf-details" aria-label="Company details">
          {b.roles.length > 0 && <section><h2>Network roles</h2><ul>{b.roles.map((r) => <li key={r}>{r}</li>)}</ul></section>}
          {b.facts.length > 0 && <section><h2>Key facts</h2><dl>{b.facts.map((f) => <div key={f.label}><dt>{f.label}</dt><dd>{f.value}</dd></div>)}</dl></section>}
          {b.github && <section><h2>Public code</h2><p>{githubLine(b.github)}</p><a href={b.github.url} target="_blank" rel="noopener noreferrer">View on GitHub</a></section>}
          <section><h2>Links</h2><ul>{b.website && <li><a href={b.website} target="_blank" rel="noopener noreferrer">Company website</a></li>}<li><a href={`/registry/${encodeURIComponent(b.registryId)}`}>Full registry profile</a></li></ul></section>
        </div>
        {b.missing.length > 0 && <p className="bf-note">{missingLine(b)}</p>}
        <section><h2>Canton news</h2>{b.stories.length ? <ul className="bf-news">{b.stories.map((s) => <li key={s.url}><a href={s.url} target="_blank" rel="noopener noreferrer">{s.title}</a><span>{[s.source, longDate(s.date)].filter(Boolean).join(", ")}</span></li>)}</ul> : <p>No Canton stories on file name this company in the headline.</p>}
          {b.storyTotal > b.stories.length && <p className="bf-note">The newest {b.stories.length} of {b.storyTotal} on file.</p>}</section>
        {b.peers.length > 0 && <section><h2>Named together with</h2><ul className="bf-peers">{b.peers.map((p) => <li key={p.name}>{p.slug ? <Link to={ONE} params={{ company: p.slug }}>{p.name}</Link> : p.name}</li>)}</ul><p className="bf-note">From shared coverage or shared ownership records. Not proof of a business relationship.</p></section>}
      </div>
      <footer className="bf-foot">Sources: {b.sources.map((s, i) => <span key={s.url}>{i > 0 && ", "}<a href={s.url} target="_blank" rel="noopener noreferrer">{s.name}</a></span>)}{b.github && ", GitHub"}. Company profile checked {b.profileDate ? longDate(b.profileDate) : "date unknown"}. For information only, not investment advice.</footer>
    </div>
    <WebColumn name={b.name} />
  </article>;
}

import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { BookOpen, Database, Github, Globe, ExternalLink, FileText, ArrowLeft, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { LogoImage } from '@/components/LogoImage';
import { STAGE_LABEL, VERIF } from '@/components/dashboard/registry-data';
import { profileHref, type CompanyProfile } from './profile-data';
import './company-review.css';

const tabs = [
  { id: 'overview', label: 'Overview', icon: BookOpen },
  { id: 'registry', label: 'Registry data', icon: Database },
  { id: 'github', label: 'GitHub', icon: Github },
  { id: 'sources', label: 'Evidence', icon: Check },
] as const;
type Tab = typeof tabs[number]['id'];

export function CompanyReview({ profile }: { profile: CompanyProfile }) {
  const [tab, setTab] = useState<Tab>('overview');
  const { project: p, github: g, sections, sources } = profile;
  const repository = p.links.find((l) => l.type === 'github');
  const changeTab = (next: Tab) => setTab(next);
  return <main className="company-review">
    <nav className="cr-breadcrumb" aria-label="Breadcrumb">
      <Link to="/registry"><ArrowLeft size={13} /> Project Registry</Link><span>/</span><span>Company preview</span>
    </nav>
    <header className="cr-cover">
      <div className="cr-cover-top">
        <LogoImage className="cr-logo" src={profileHref(p.logo || '/favicon.svg')} alt={`${p.name} logo`} />
        <div><div className="cr-kicker">{p.categories.join(' · ')} · Company profile</div><h1>{p.name}</h1><p className="cr-tagline">{p.tagline?.text || p.descriptions[0]?.text}</p></div>
      </div>
      <div className="cr-actions">
        <Button asChild><a href={profileHref(p.website || '/')}><Globe /> Website</a></Button>
        {p.links.filter((l) => l.type !== 'website').map((l) => <Button variant="outline" asChild key={l.url}><a href={profileHref(l.url)} {...(l.url.includes('canton.w3ai.io') ? {} : { target: '_blank', rel: 'noopener noreferrer' })}>{l.type === 'github' ? <Github /> : l.type === 'docs' ? <FileText /> : <ExternalLink />}{l.type === 'github' ? 'GitHub' : l.type === 'docs' ? 'API docs' : l.type === 'x' ? 'X' : l.type}</a></Button>)}
        <Button variant="ghost" asChild><Link to="/$" params={{ _splat: `registry/${p.id}` }}>Original Registry <ExternalLink /></Link></Button>
        <Button variant="ghost" asChild><Link to="/$" params={{ _splat: `research/spotlight-${p.id}` }}>Original Showcase <ExternalLink /></Link></Button>
      </div>
      <div className="cr-stats">
        <div><b>{STAGE_LABEL[p.adoption.stage] || p.adoption.stage}</b><span>Adoption evidence</span></div>
        <div><b>{g.repos}</b><span>Attributed repository</span></div>
        <div><b>{p.relationship_count}</b><span>Mapped relationship</span></div>
        <div><b>{p.completeness}%</b><span>Record completeness</span></div>
      </div>
    </header>
    <div className="cr-tabs" role="tablist" aria-label="Company details">
      {tabs.map(({ id, label, icon: Icon }) => <Button key={id} id={`cr-tab-${id}`} role="tab" variant="ghost" aria-selected={tab === id} aria-controls="cr-panel" tabIndex={tab === id ? 0 : -1} onClick={() => changeTab(id)} onKeyDown={(e) => {
        if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(e.key)) return;
        e.preventDefault();
        const index = tabs.findIndex((t) => t.id === tab);
        const next = e.key === 'Home' ? tabs[0] : e.key === 'End' ? tabs[tabs.length - 1] : tabs[(index + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
        if (next) { changeTab(next.id); document.getElementById(`cr-tab-${next.id}`)?.focus(); }
      }}><Icon />{label}</Button>)}
    </div>
    <div className="cr-layout">
      <div className="cr-content" id="cr-panel" role="tabpanel" aria-labelledby={`cr-tab-${tab}`} tabIndex={0}>
        {tab === 'overview' && <>
          <section><h2>Company overview</h2><p>{p.descriptions[0]?.text}</p></section>
          {sections.map((s, i) => <section key={s.title} id={`cr-section-${i}`}><h2>{s.title}</h2>{s.paragraphs.map((text, n) => <p key={n}>{text}</p>)}</section>)}
        </>}
        {tab === 'registry' && <>
          <section><h2>Classification &amp; provenance</h2><dl className="cr-field-grid">
            <div><dt>Registry ID</dt><dd>{p.id}</dd></div><div><dt>Directory coverage</dt><dd>{VERIF[p.verification]?.[0] || p.verification}</dd></div>
            <div><dt>Categories</dt><dd>{p.categories.join(', ') || 'Not recorded'}</dd></div><div><dt>Network roles</dt><dd>{p.roles.join(', ') || 'No confirmed role recorded'}</dd></div>
            <div><dt>Utilities</dt><dd>{p.utilities.join(', ') || 'Not recorded'}</dd></div><div><dt>Aliases</dt><dd>{p.aliases?.map((a) => a.name).join(', ') || 'None recorded'}</dd></div>
          </dl></section>
          <section><h2>Directory descriptions</h2>{p.descriptions.map((d, i) => <section key={i}><p>{d.text}</p>{d.url && <a href={profileHref(d.url)} target="_blank" rel="noopener noreferrer">{d.source || 'Original source'} <ExternalLink size={13} /></a>}</section>)}</section>
          <section><h2>Unverified information</h2><p>These fields have no confirmed value in the saved record.</p><div className="cr-tags">{p.unavailable?.map((key) => <span key={key}>{key.replace(/_/g, ' ')}</span>)}</div></section>
        </>}
        {tab === 'github' && <section><h2>Public code footprint</h2>{repository ? <>
          <a className="cr-source" href={repository.url} target="_blank" rel="noopener noreferrer"><div><strong>{repository.url.replace('https://github.com/', '')}</strong><small>Official Canton Signals repository</small></div><ExternalLink /></a>
          <dl className="cr-field-grid"><div><dt>Attributed repositories</dt><dd>{g.repos}</dd></div><div><dt>Public code momentum</dt><dd>{g.score == null ? 'Not available' : `${g.score.toFixed(1)} / 100`}</dd></div></dl>
          <div className="cr-note"><p>Only this confirmed repository is attributed to Canton Signals. Other PlatoDataNetwork repositories are excluded. Public code activity does not measure private engineering.</p></div>
        </> : <p>No public repository is linked to this record.</p>}</section>}
        {tab === 'sources' && <>
          <section><h2>Canton affiliation evidence</h2>{Object.values(p.adoption.evidence || {}).flat().map((e) => <div key={`${e.url}-${e.quote}`} className="cr-note"><p>{e.quote}</p><a href={profileHref(e.url)} target="_blank" rel="noopener noreferrer">{e.source} · {e.date}</a></div>)}<p>{p.adoption.basis}</p></section>
          <section><h2>Sources &amp; references</h2>{sources.map((s) => <a className="cr-source" key={s.url} href={profileHref(s.url)} target="_blank" rel="noopener noreferrer"><div><strong>{s.label}</strong><small>{s.url.replace(/^https?:\/\//, '')}</small></div><ExternalLink /></a>)}</section>
        </>}
      </div>
      <aside className="cr-sidebar">
        <section><h2>Company facts</h2><dl>{Object.entries(p.facts).filter(([, f]) => f.value).map(([name, f]) => <div key={name}><dt>{name}</dt><dd>{f.value}</dd></div>)}<div><dt>Last verified</dt><dd>{p.last_verified || 'Not recorded'}</dd></div></dl></section>
        {tab === 'overview' && <section><h2>In this profile</h2>{sections.map((s, i) => <a key={s.title} href={`#cr-section-${i}`}>{s.title}</a>)}</section>}
        <section><h2>Evidence limits</h2><p>A directory listing is not proof of an official Canton role, funding approval or production deployment.</p></section>
      </aside>
    </div>
    <footer className="cr-footer">Owned and published by Infiniti Markets LLC. AI-assisted, source-linked research for information only; not investment advice. <Link to="/disclaimer">Full disclosures</Link>.</footer>
  </main>;
}
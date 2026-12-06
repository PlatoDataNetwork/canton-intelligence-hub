import { Link } from '@tanstack/react-router';
import { Github, Globe, ExternalLink, FileText } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { LogoImage } from '@/components/LogoImage';
import { STAGE_LABEL, VERIF } from '@/components/dashboard/registry-data';
import { profileHref, type CompanyProfile } from './profile-data';
import './company-review.css';

export function CompanyReview({ profile }: { profile: CompanyProfile }) {
  const { project: p, github: g, sections, sources, headline, summary, connections } = profile;
  const repository = p.links.find((l) => l.type === 'github');
  const contents = [...sections.map((s, i) => ({ id: `cr-section-${i}`, title: s.title })),
    { id: 'cr-registry', title: 'Registry classification' }, { id: 'cr-descriptions', title: 'Directory descriptions' },
    { id: 'cr-github', title: 'Public code footprint' }, { id: 'cr-evidence', title: 'Canton affiliation evidence' },
    { id: 'cr-unavailable', title: 'Unverified information' }, { id: 'cr-sources', title: 'Sources & references' }];
  return <main className="company-review ci-host"><div className="scp">
    <div className="eyebrow"><Link to="/showcase">Showcase</Link> / {p.categories[0] || 'Ecosystem'}</div>
    <header className="scp-hero">
      <div className="scp-top"><div className="scp-main">
        <div className="scp-id"><LogoImage className="scp-logo" src={profileHref(p.logo || '/favicon.svg')} alt={`${p.name} logo`} /><div><div className="scp-kicker">{p.categories[0]} · Company profile</div><h1>{p.name}</h1></div></div>
        <p className="scp-head">{headline}</p><p className="scp-lede">{summary}</p>
      </div><aside className="scp-glance"><h3>At a glance</h3><dl>
        <div><dt>Company</dt><dd>{p.name}</dd></div>
        {Object.entries(p.facts).filter(([, f]) => f.value).map(([name, f]) => <div key={name}><dt>{name}</dt><dd>{f.value}</dd></div>)}
        <div><dt>Website</dt><dd><a className="scp-site" href={profileHref(p.website || '/')}>{p.website?.replace(/^https?:\/\//, '').replace(/\/$/, '')}</a></dd></div>
        <div><dt>Last verified</dt><dd>{p.last_verified || 'Not recorded'}</dd></div>
      </dl></aside></div>
      <div className="scp-actions">
        <Button asChild><Link to="/$" params={{ _splat: `registry/${p.id}` }}>Registry profile →</Link></Button>
        {repository && <Button variant="outline" asChild><a href={profileHref(repository.url)} target="_blank" rel="noopener noreferrer"><Github />GitHub</a></Button>}
        {p.links.filter((l) => l.type !== 'github' && l.type !== 'website').map((l) => <Button variant="outline" asChild key={l.url} {...(l.type === 'x' ? { size: 'icon' } : {})}><a href={profileHref(l.url)} aria-label={l.type === 'x' ? 'X' : undefined} title={l.type === 'x' ? 'X' : undefined} {...(l.url.includes('canton.w3ai.io') ? {} : { target: '_blank', rel: 'noopener noreferrer' })}>{l.type === 'x' ? <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M18.2 2.2h3.3l-7.2 8.3 8.5 11.2h-6.7l-5.2-6.8-5.9 6.8H1.7l7.7-8.8L1.3 2.2h6.9l4.7 6.2 5.3-6.2zm-1.2 17.5h1.8L7.1 4.1H5.2l11.8 15.6z" /></svg> : <><FileText />{l.type === 'docs' ? 'Docs' : l.type}</>}</a></Button>)}
        <Button variant="outline" asChild><a href={profileHref(p.website || '/')}><Globe />Website</a></Button>
      </div>
      <div className="scp-kpis">
        <div><b>{p.categories[0]}</b><span>Sector</span></div>
        <div><b>{STAGE_LABEL[p.adoption.stage] || p.adoption.stage}</b><span>Adoption stage</span></div>
        <div><b>{p.relationship_count}</b><span>Mapped relationships</span></div>
        <div><b>{g.repos}</b><span>GitHub repositories</span></div>
      </div>
    </header>
    <div className="scp-body">
      <article className="rs-article scp-article">
        <h2 className="scp-title">{headline}</h2><p>{p.descriptions[0]?.text}</p>
        {sections.map((s, i) => <section key={s.title} id={`cr-section-${i}`}><h2>{s.title}</h2>{s.paragraphs.map((text, n) => <p key={n}>{text}</p>)}</section>)}
        <section id="cr-registry"><h2>Registry classification</h2><dl className="cr-field-grid">
          <div><dt>Registry ID</dt><dd>{p.id}</dd></div><div><dt>Directory coverage</dt><dd>{VERIF[p.verification]?.[0] || p.verification}</dd></div>
          <div><dt>Categories</dt><dd>{p.categories.join(', ') || 'Not recorded'}</dd></div><div><dt>Network roles</dt><dd>{p.roles.join(', ') || 'No confirmed role recorded'}</dd></div>
          <div><dt>Utilities</dt><dd>{p.utilities.join(', ') || 'Not recorded'}</dd></div><div><dt>Aliases</dt><dd>{p.aliases?.map((a) => a.name).join(', ') || 'None recorded'}</dd></div>
          <div><dt>Record completeness</dt><dd>{p.completeness}%</dd></div><div><dt>News mentions</dt><dd>{p.adoption.news_mentions}</dd></div>
        </dl></section>
        <section id="cr-descriptions"><h2>Directory descriptions</h2>{p.descriptions.map((d, i) => <div className="cr-description" key={i}>{i > 0 && <p>{d.text}</p>}{d.url && <a href={profileHref(d.url)} target="_blank" rel="noopener noreferrer">{d.source || 'Original source'} <ExternalLink size={13} /></a>}{i === 0 && <small>Source of the company introduction above.</small>}</div>)}</section>
        <section id="cr-github"><h2>Public code footprint</h2>{repository ? <>
          <a className="cr-source" href={repository.url} target="_blank" rel="noopener noreferrer"><div><strong>{repository.url.replace('https://github.com/', '')}</strong><small>Official Canton Signals repository</small></div><ExternalLink /></a>
          <dl className="cr-field-grid"><div><dt>Public code momentum</dt><dd>{g.score == null ? 'Not available' : `${g.score.toFixed(1)} / 100`}</dd></div></dl>
          <p>Only this confirmed repository is attributed to Canton Signals. Other PlatoDataNetwork repositories are excluded. Public code activity does not measure private engineering.</p>
        </> : <p>No public repository is linked to this record.</p>}</section>
        <section id="cr-evidence"><h2>Canton affiliation evidence</h2>{Object.values(p.adoption.evidence || {}).flat().map((e) => <blockquote key={`${e.url}-${e.quote}`}><p>{e.quote}</p><a href={profileHref(e.url)} target="_blank" rel="noopener noreferrer">{e.source} · {e.date}</a></blockquote>)}<p>{p.adoption.basis}</p></section>
        <section id="cr-unavailable"><h2>Unverified information</h2><p>These fields have no confirmed value in the saved record.</p><div className="cr-tags">{p.unavailable?.map((key) => <span key={key}>{key.replace(/_/g, ' ')}</span>)}</div></section>
        <section id="cr-sources"><h2>Sources &amp; references</h2>{sources.map((s) => <a className="cr-source" key={s.url} href={profileHref(s.url)} target="_blank" rel="noopener noreferrer"><div><strong>{s.label}</strong><small>{s.url.replace(/^https?:\/\//, '')}</small></div><ExternalLink /></a>)}</section>
      </article>
      <aside className="scp-side">
        <section className="scp-toc"><h3>In this profile</h3><ol>{contents.map((s) => <li key={s.id}><a href={`#${s.id}`}>{s.title}</a></li>)}</ol></section>
        {!!connections.length && <section><h3>Network connections</h3><ul className="scp-links">{connections.map((c) => <li key={`${c.id}-${c.kind}`}><Link to="/$" params={{ _splat: `registry/${c.id}` }}><span>{c.name}</span><em>{c.kind.replace(/_/g, ' ')}</em></Link><p className="cr-connection-evidence">{c.evidence}</p></li>)}</ul></section>}
      </aside>
    </div>
    <footer className="cr-footer">Owned and published by Infiniti Markets LLC. AI-assisted, source-linked research for information only; not investment advice. <Link to="/disclaimer">Full disclosures</Link>.</footer>
  </div></main>;
}

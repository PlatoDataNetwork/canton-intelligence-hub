import { SnapshotFreshness } from "@/components/site/SnapshotFreshness";
import { useRef } from 'react';
import { Icon, PlaneGraphic, WireGlobe } from './Graphics';
import type { AtlasData, Metric } from './data';
import { progressPercent } from './animation';
import { useAtlasMotion } from './useAtlasMotion';
import './atlas.css';

function Count({ value, decimal = false }: { value: number | null; decimal?: boolean }) {
  if (value == null) return <span aria-label="Not available">—</span>;
  return <span className="atlas-count" data-count={value} data-decimal={decimal || undefined} aria-label={decimal ? value.toFixed(1) : value.toLocaleString('en-US')}>{decimal ? value.toFixed(1) : value.toLocaleString('en-US')}</span>;
}
function SectionHeading({ number, title, subtitle }: { number: string; title: string; subtitle?: string }) {
  return <header className="section-heading"><span>{number}</span><div><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div></header>;
}

/** Evidence Atlas Overview, embedded in the dashboard shell. All figures come from `data`. */
export default function EvidenceAtlas({ data, onNavigate }: { data: AtlasData; onNavigate: (href: string) => void }) {
  const root = useRef<HTMLDivElement>(null);
  useAtlasMotion(root, data);
  const go = (href?: string) => (event: React.MouseEvent) => { if (!href || href.startsWith('http')) return; event.preventDefault(); onNavigate(href); };
  const MetricRail = ({ metrics, className = '' }: { metrics: Metric[]; className?: string }) => (
    <div className={`metric-rail ${className}`}>{metrics.map((m) => {
      const body = <><strong><Count value={m.value} /></strong><span>{m.label}</span></>;
      return m.href ? <a className="metric" key={m.label} href={m.href} onClick={go(m.href)}>{body}</a> : <div className="metric" key={m.label}>{body}</div>;
    })}</div>
  );
  const maximum = Math.max(0, ...data.utilities.map((r) => r.value));
  return <div ref={root} className="atlas-root embedded" id="top">
    <main id="atlas-content" className="atlas-content">
      <section className="atlas-hero" data-reveal><div className="hero-copy"><span className="eyebrow">Evidence Atlas</span><h1 className="notranslate" translate="no">{data.brand}</h1><p>{data.introduction}</p>
        <div className="concept-label">Registry snapshot {data.registryDate ?? '—'} <span>—</span> GitHub snapshot {data.githubDate ?? '—'}</div>
        <SnapshotFreshness className="concept-label" />
        <a className="hero-total" href={data.projectHref} onClick={go(data.projectHref)}><strong><Count value={data.projectCount} /></strong><span>Projects in Registry</span></a></div>
        <div className="hero-art" aria-hidden="true"><PlaneGraphic /><div className="art-caption"><span>People<br />Projects<br />Data<br />Connections<br />Real-world<br />Impact</span><i /><span>The Canton<br />ecosystem<br />in context</span></div></div></section>
      <section className="overview-metrics" aria-label="Ecosystem statistics" data-reveal><MetricRail metrics={data.metrics} /></section>
      <div className="ranking-split">
        <section className="utility-section" data-reveal><SectionHeading number="01" title="Projects by network utility" subtitle="Tags assigned by the official directory. A project can carry several." />
          <div className="utility-list">{data.utilities.map((row) => <a className="utility-row" key={row.label} href={row.href} onClick={go(row.href)}><span>{row.label}</span><div className="utility-track"><div className="utility-fill" data-progress={progressPercent(row.value, maximum)} role="progressbar" aria-label={row.label} aria-valuemin={0} aria-valuemax={maximum} aria-valuenow={row.value} /></div><strong><Count value={row.value} /></strong></a>)}</div></section>
        <section className="role-section" data-reveal><SectionHeading number="02" title="Projects by Canton role" subtitle="Roles assigned by the official directory." />
          <ol className="role-list">{data.roles.map((role, i) => <li key={role.label}><a href={role.href} onClick={go(role.href)} style={{ display: 'contents' }}><span className="rank">{String(i + 1).padStart(2, '0')}</span><span>{role.label}</span><strong><Count value={role.value} /></strong></a></li>)}</ol>
          <div className="role-art" aria-hidden="true"><WireGlobe /><p>A more<br />connected<br />financial<br />system</p></div></section>
      </div>
      <section className="adoption-section" data-reveal><SectionHeading number="03" title="Adoption evidence ladder" subtitle="Highest stage for which a source sentence exists. Claims, not verification. Distinct stages, not a conversion funnel." />
        <div className="adoption-ladder"><div className="ladder-line" data-progress={100} aria-hidden="true" />{data.adoption.map((s) => <a className="adoption-stage" key={s.label} href={s.href} onClick={go(s.href)}><i /><strong><Count value={s.value} /></strong><span>{s.label}</span></a>)}</div></section>
      <section className="github-section" id="github" data-reveal><SectionHeading number="04" title="GitHub Stats" subtitle={`Registry-linked GitHub accounts, snapshot ${data.githubDate ?? '—'}.`} />
        <div className="github-body"><div className="github-art" aria-hidden="true"><PlaneGraphic small /><div className="github-medallion"><Icon name="github" /></div></div><MetricRail metrics={data.github} className="github-metrics" /></div></section>
      <div className="bottom-split">
        <section className="momentum-section" data-reveal><SectionHeading number="05" title="Developer momentum — Canton repositories" subtitle="Top scored repositories." />
          <div className="table-scroll"><table><thead><tr><th>#</th><th>Repository</th><th>Contributors</th><th>Momentum</th></tr></thead><tbody>{data.repositories.map((r, i) => <tr key={r.name}><td>{String(i + 1).padStart(2, '0')}</td><td><a href={r.href} target="_blank" rel="noopener noreferrer">{r.name}</a></td><td><Count value={r.contributors} /></td><td>{r.repoHref ? <a href={r.repoHref} onClick={go(r.repoHref)}><Count value={r.momentum} decimal /></a> : <Count value={r.momentum} decimal />}</td></tr>)}</tbody></table></div></section>
        <section className="modules-section" data-reveal><SectionHeading number="06" title="What is live in this build" subtitle="Status of each module against the build brief." />
          <ul>{data.modules.map((m) => <li key={m.label}><a href={m.href} onClick={go(m.href)} title={m.description}><i className={m.available ? 'status-dot' : 'status-dot unavailable'} /><span>{m.label}<small style={{ display: 'block', color: 'var(--atlas-muted)', fontSize: 11, marginTop: 2 }}>{m.description}</small></span><span className="module-status"><i className={m.available ? 'status-dot' : 'status-dot unavailable'} />{m.status}</span></a></li>)}</ul></section>
      </div>
      <footer className="atlas-footer"><p><strong>{data.brand}</strong><span>Evidence for a more open financial system.</span></p><span>Registry snapshot {data.registryDate ?? '—'}</span></footer>
    </main>
  </div>;
}

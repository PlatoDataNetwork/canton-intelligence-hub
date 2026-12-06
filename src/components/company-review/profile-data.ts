import type { Project, Gh } from '@/components/dashboard/registry-data';

export type ProfileProject = Omit<Project, 'descriptions' | 'facts' | 'adoption'> & {
  last_verified?: string;
  sources: { name: string; kind: string; url: string; checked_at?: string }[];
  unavailable?: string[];
  adoption: Project['adoption'] & { basis?: string; evidence?: Record<string, { quote: string; source: string; url: string; date: string }[]> };
  facts: Record<string, { value?: string; source?: string; url?: string }>;
  descriptions: { text: string; source?: string; url?: string }[];
};
export type SourceLink = { label: string; url: string };
export type NarrativeSection = { title: string; paragraphs: string[] };
export type CompanyProfile = { project: ProfileProject; github: Gh; sections: NarrativeSection[]; sources: SourceLink[]; headline: string; summary: string; connections: { id: string; name: string; kind: string; evidence: string; url?: string }[] };

/** Canonical company facts are read from the Registry, never copied into a review fixture. */
export const REVIEW_PROJECT_ID = 'canton-signals';

export function uniqueSources(links: SourceLink[]): SourceLink[] {
  const seen = new Set<string>();
  return links.filter((link) => {
    let parsed: URL;
    try { parsed = new URL(link.url); } catch { return false; }
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    const key = `${parsed.origin}${parsed.pathname.replace(/\/$/, '')}${parsed.search}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** First-party destinations stay on the host serving the review. */
export function profileHref(url: string): string {
  try {
    const parsed = new URL(url);
    return parsed.hostname === 'canton.w3ai.io' ? `${parsed.pathname}${parsed.search}${parsed.hash}` : url;
  } catch { return url; }
}

export async function loadCompanyProfile(): Promise<CompanyProfile> {
  const [registry, github, article, showcases] = await Promise.all([
    fetch('/canton/data/registry.json').then(async (r) => { if (!r.ok) throw new Error('Company record is unavailable.'); return r.json() as Promise<{ projects: ProfileProject[]; relationships: { a: string; b: string; kind: string; evidence: string; url?: string }[] }>; }),
    fetch('/canton/data/registry-gh.json').then(async (r) => { if (!r.ok) throw new Error('Code snapshot is unavailable.'); return r.json() as Promise<{ gh: Record<string, Gh> }>; }),
    fetch('/canton/research/spotlights/canton-signals.article.html').then(async (r) => { if (!r.ok) throw new Error('Company research is unavailable.'); return r.text(); }),
    fetch('/canton/research/spotlights.json').then(async (r) => { if (!r.ok) throw new Error('Showcase is unavailable.'); return r.json() as Promise<{ pid: string; title: string; desc: string }[]>; }),
  ]);
  const project = registry.projects.find((p) => p.id === REVIEW_PROJECT_ID);
  if (!project) throw new Error('Canton Signals is not in the saved Project Registry.');
  const doc = new DOMParser().parseFromString(article, 'text/html');
  const sections: NarrativeSection[] = [];
  let section: NarrativeSection | undefined;
  // Facts, company links, source list and authorship each have one structured home below.
  for (const node of Array.from(doc.body.children)) {
    if (node.tagName === 'H2') {
      const title = node.textContent?.trim() || '';
      if (['Key facts', 'Company links', 'Sources', 'About the author'].includes(title)) { section = undefined; continue; }
      section = { title, paragraphs: [] };
      sections.push(section);
    } else if (section && node.tagName === 'P') {
      const text = node.textContent?.trim();
      if (text) section.paragraphs.push(text);
    }
  }
  const sources = uniqueSources([
    ...project.sources.map((s) => ({ label: s.name, url: s.url })),
    ...Object.entries(project.facts).flatMap(([label, f]) => f.url ? [{ label: `${label} · ${f.source || 'Source'}`, url: f.url }] : []),
    ...Array.from(doc.querySelectorAll<HTMLAnchorElement>('a[href]')).map((a) => ({ label: a.textContent?.trim() || a.href, url: a.getAttribute('href') || '' })),
  ]);
  const showcase = showcases.find((s) => s.pid === project.id);
  const connections = registry.relationships.filter((e) => e.a === project.id || e.b === project.id).flatMap((e) => {
    const other = registry.projects.find((p) => p.id === (e.a === project.id ? e.b : e.a));
    return other ? [{ id: other.id, name: other.name, kind: e.kind, evidence: e.evidence, ...(e.url ? { url: e.url } : {}) }] : [];
  });
  return { project, github: github.gh[project.id] ?? { repos: 0, score: null }, sections, sources, connections,
    headline: showcase?.title.replace(/^Showcase:\s*[^—]*—\s*/, '') || project.tagline?.text || project.name,
    summary: showcase?.desc || project.descriptions[0]?.text || '' };
}
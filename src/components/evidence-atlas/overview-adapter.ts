import { dashboardHref } from "@/lib/dashboard-path";
import type { AtlasData, Metric, Ranking } from './data';

/** "1,234" -> 1234, "95.9" -> 95.9, "—"/"" -> null. Never invents a zero. */
export function parseFigure(text: string | null | undefined): number | null {
  const clean = (text ?? '').replace(/[,\s]/g, '');
  if (!/^-?\d+(\.\d+)?$/.test(clean)) return null;
  return Number(clean);
}

/** Legacy "#/registry?util=x" or onclick "CIH.hash='#/x'" -> "/registry?util=x". */
export function toAppHref(raw: string | null | undefined): string | undefined {
  if (!raw) return undefined;
  const m = raw.match(/#\/([^'"]*)/);
  if (m) return dashboardHref(m[1] ?? "");
  return raw.startsWith('http') ? raw : undefined;
}

const text = (el: Element | null | undefined) => (el?.textContent ?? '').trim();

function readBars(bars: Element | null | undefined): Ranking[] {
  if (!bars) return [];
  const labels = Array.from(bars.querySelectorAll(':scope > .l'));
  const values = Array.from(bars.querySelectorAll(':scope > .v'));
  return labels.map((l, i) => ({ label: text(l), value: parseFigure(text(values[i])) ?? 0, href: toAppHref(l.querySelector('a')?.getAttribute('href')) }));
}

function readKpis(nodes: Element[]): Metric[] {
  return nodes.map((k) => ({ label: text(k.querySelector('span')), value: parseFigure(text(k.querySelector('b'))), href: toAppHref(k.getAttribute('href')) }));
}

/** Reads the canonical Overview calculations already rendered by the dashboard. Returns null until ready. */
export function readOverview(view: Element): AtlasData | null {
  const kpiNodes = Array.from(view.querySelectorAll('.kpis-overview > .kpi'));
  const grids = Array.from(view.querySelectorAll(':scope > .grid'));
  if (!kpiNodes.length || grids.length < 2) return null;
  const [first, ...rest] = readKpis(kpiNodes);
  const lede = text(view.querySelector(':scope > .lede'));
  const ranking = grids[0]!.children;
  const roleBars = ranking[1]?.querySelectorAll('.bars');
  const gh = grids[1]!.children[0];
  const ghSub = text(gh?.querySelector('.sub'));
  const rows = Array.from(grids[1]!.children[1]?.querySelectorAll('tr.row') ?? []);
  const live = view.querySelector(':scope > .card:last-of-type');
  return {
    brand: text(view.querySelector(':scope > h1')) || 'Canton Signals',
    introduction: lede,
    registryDate: lede.match(/\d{4}-\d{2}-\d{2}/)?.[0] ?? null,
    githubDate: ghSub.match(/snapshot\s+([^.\s][^.]*?)\.?$/i)?.[1]?.trim() || null,
    projectCount: first?.value ?? null,
    projectHref: first?.href,
    metrics: rest,
    utilities: readBars(ranking[0]?.querySelector('.bars')),
    roles: readBars(roleBars?.[0]),
    adoption: readBars(roleBars?.[1]),
    github: readKpis(Array.from(gh?.querySelectorAll('.gh-stats > .kpi') ?? [])),
    repositories: rows.map((r) => {
      const a = r.querySelector('a'); const n = r.querySelectorAll('td.n');
      return { name: text(a), href: a?.getAttribute('href') ?? '', repoHref: toAppHref(r.getAttribute('onclick')), contributors: parseFigure(text(n[0])), momentum: parseFigure(text(n[1])) };
    }),
    modules: Array.from(live?.querySelectorAll('tr.row') ?? []).map((r) => {
      const td = r.querySelectorAll('td'); const status = text(td[1]);
      return { label: text(td[0]), status, available: status === 'Live', description: text(td[2]), href: toAppHref(r.getAttribute('onclick')) ?? '/overview' };
    }),
  };
}

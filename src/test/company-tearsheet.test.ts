import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { afterEach, expect, it, vi } from 'vitest';

afterEach(() => { document.body.innerHTML = ''; });

function company() {
  const view = document.createElement('main');
  document.body.append(view);
  const reload = vi.fn();
  const fetch = vi.fn(async () => ({ ok: true, json: async () => ({ projects: {} }) }));
  const w: { CompanyDashboard?: { render: (c: unknown) => void } } = {};
  runInNewContext(readFileSync('public/canton/company.js', 'utf8'), {
    window: w, document, fetch, location: { reload }, URL, setTimeout, clearTimeout,
    CIH: { abs: (s: string) => s, hash: '#/project/sample?tab=research' },
  });
  w.CompanyDashboard?.render({
    view, id: 'sample', state: { companyTab: 'research' },
    p: { id: 'sample', name: 'Sample', verification: 'independent', links: [], roles: [], utilities: [], categories: [], descriptions: [], facts: {}, sources: [], completeness: 0, news: [], relationship_count: 0, adoption: { stage: 'listed', stage_index: 0 }, unavailable: [] },
    g: { repos: [], an: [] }, G: { generated: '2026-12-25' }, R: { generated: '2026-12-06', relationships: [], news: [] }, P: {},
    h: { esc: String, logo: () => '', pill: String, dot: () => '', num: String, STAGE_LABEL: { listed: 'Listed' }, VERIF: { independent: ['Independent directory only', 'gray'] } },
  });
  return { view, reload, fetch };
}

it('uses the existing snapshots without a live research or AI request', () => {
  const { view, fetch } = company();
  expect(view.querySelector('article')?.textContent).toContain('2026-12-06');
  expect(view.querySelector('article')?.textContent).toContain('coverage gap, not evidence');
  expect(fetch.mock.calls.flat()).not.toContain('/api/agent');
  expect(fetch).toHaveBeenCalledTimes(1); // Existing supplemental whitepaper lookup only.
});

it('refresh reloads the current company URL without launching a research job', () => {
  const { view, reload, fetch } = company();
  view.querySelector<HTMLButtonElement>('#refreshResearch')?.click();
  expect(reload).toHaveBeenCalledOnce();
  expect(fetch).toHaveBeenCalledTimes(1);
});
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { afterEach, expect, it, vi } from 'vitest';

afterEach(() => { document.body.innerHTML = ''; vi.useRealTimers(); });

function company() {
  const view = document.createElement('main');
  document.body.append(view);
  const reload = vi.fn();
  const quiet = vi.fn();
  const fetch = vi.fn(async () => ({ ok: true, json: async () => ({ projects: {} }) }));
  const exportTearsheet = vi.fn(async () => {});
  const w: { CompanyDashboard?: { render: (c: unknown) => void }; CantonPdfExport: () => Promise<{ exportTearsheet: typeof exportTearsheet }> } = {
    CantonPdfExport: async () => ({ exportTearsheet }),
  };
  runInNewContext(readFileSync('public/canton/company.js', 'utf8'), {
    window: w, document, fetch, location: { reload }, URL, Date, setTimeout, clearTimeout,
    CIH: { abs: (s: string) => s, hash: '#/project/sample?tab=brief', quiet },
  });
  w.CompanyDashboard?.render({
    view, id: 'sample', state: { companyTab: 'research' },
    p: { id: 'sample', name: 'Sample', verification: 'independent', links: [], roles: [], utilities: [], categories: [], descriptions: [], facts: {}, sources: [], completeness: 0, news: [], relationship_count: 0, adoption: { stage: 'listed', stage_index: 0 }, unavailable: [] },
    g: { repos: [], an: [] }, G: { generated: '2026-12-25' }, R: { generated: '2026-12-06', relationships: [], news: [] }, P: {},
    h: { esc: String, logo: () => '', pill: String, dot: () => '', num: String, STAGE_LABEL: { listed: 'Listed' }, VERIF: { independent: ['Independent directory only', 'gray'] } },
  });
  return { view, reload, fetch, quiet, exportTearsheet };
}

it('uses the existing snapshots without a live research or AI request', () => {
  const { view, fetch } = company();
  expect(view.querySelector('article')?.textContent).toContain('2026-12-06');
  expect(view.querySelector('article')?.textContent).toContain('coverage gap, not evidence');
  expect(fetch.mock.calls.flat()).not.toContain('/api/agent');
  expect(fetch).toHaveBeenCalledTimes(1); // Existing supplemental whitepaper lookup only.
});

it('refresh opens the rebuilt Research report without launching a research job', () => {
  const { view, reload, fetch, quiet } = company();
  view.querySelector<HTMLButtonElement>('#refreshResearch')?.click();
  expect(quiet).toHaveBeenCalledWith('#/project/sample?tab=research');
  expect(reload).toHaveBeenCalledOnce();
  expect(fetch).toHaveBeenCalledTimes(1);
});

it('keeps all nine research sections in two numbered pages', () => {
  const { view } = company();
  const pages = view.querySelectorAll('.tear-page');
  expect(pages).toHaveLength(2);
  expect(pages[0]?.textContent).toContain('04 — Business research');
  expect(pages[1]?.textContent).toContain('05 — Public engineering');
  expect(pages[1]?.textContent).toContain('09 — Sources & method');
  expect(pages[1]?.textContent).toContain('No primary profile sources recorded');
});

it('rebuilds the preparation time on screen refresh without changing source dates', () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-25T13:20:00Z'));
  const before = company();
  expect(before.view.querySelector('time')?.dateTime).toBe('2026-12-25T13:20:00.000Z');
  document.body.innerHTML = ''; // A screen reload replaces the previous document.
  vi.setSystemTime(new Date('2026-12-25T13:21:00Z'));
  const after = company();
  expect(after.view.querySelector('time')?.dateTime).toBe('2026-12-25T13:21:00.000Z');
  expect(after.view.querySelector('.tear-dates')?.textContent).toContain('Registry snapshot 2026-12-06');
  expect(after.view.querySelector('.tear-dates')?.textContent).toContain('GitHub snapshot 2026-12-25');
});

it('exports the two report pages as PDF with the canonical site link and short disclaimer', async () => {
  const { view, exportTearsheet } = company();
  view.querySelector<HTMLButtonElement>('#exportResearch')?.click();
  await vi.waitFor(() => expect(exportTearsheet).toHaveBeenCalledOnce());
  const args = exportTearsheet.mock.calls[0] as unknown as [HTMLElement, string];
  expect(args[1]).toBe('sample-canton-research.pdf');
  expect(args[0].querySelectorAll('.tear-page')).toHaveLength(2);
  expect(args[0].querySelector('a[href="https://canton.w3ai.io"]')).not.toBeNull();
  expect(args[0].querySelector('.tear-short-disclaimer')?.textContent).toContain('not investment');
});
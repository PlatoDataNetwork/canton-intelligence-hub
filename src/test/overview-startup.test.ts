import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { describe, expect, it, vi } from 'vitest';

const script = readFileSync('public/canton/app.js', 'utf8');
const snapshot = (url: string) => JSON.parse(readFileSync(`public${url}`, 'utf8'));

describe('Overview startup', () => {
  it('renders the real registry while optional market requests are still pending', async () => {
    const view = document.createElement('main');
    const tip = document.createElement('div');
    const pending = new Promise(() => {});
    const fetch = vi.fn((url: string) => url.includes('/api/public/') || url.includes('canton-index-history')
      ? pending
      : Promise.resolve({ ok: true, json: async () => snapshot(url) }));
    runInNewContext(script, {
      document: { querySelector: (s: string) => s === '#view' ? view : s === '#tip' ? tip : null, addEventListener: () => {} },
      window: {}, CIH: { hash: '#/', abs: (u: string) => `/canton/${u}`, listen: vi.fn(), scroller: { scrollTo: vi.fn() } },
      fetch, AbortSignal, URLSearchParams, URL, setTimeout, clearTimeout,
    });
    await vi.waitFor(() => expect(view.querySelector('.kpis-overview')).not.toBeNull());
    expect(Number(view.querySelector('.kpi b')?.textContent)).toBe(snapshot('/canton/data/registry.json').projects.length);
    expect(fetch).toHaveBeenCalledWith('/api/public/canton-index', expect.any(Object));
  });

  it('late market results update index fields without replacing the current view', async () => {
    const view = document.createElement('main');
    const tip = document.createElement('div');
    let finish: ((value: unknown) => void) | undefined;
    const market = new Promise(resolve => { finish = resolve; });
    runInNewContext(script, {
      document: { querySelector: (s: string) => s === '#view' ? view : s === '#tip' ? tip : null, addEventListener: () => {} },
      window: {}, CIH: { hash: '#/', abs: (u: string) => `/canton/${u}`, listen: vi.fn(), scroller: { scrollTo: vi.fn() } },
      fetch: (url: string) => url.includes('/api/public/') ? market : Promise.resolve({ ok: true, json: async () => snapshot(url) }),
      AbortSignal, URLSearchParams, URL, setTimeout, clearTimeout,
    });
    await vi.waitFor(() => expect(view.querySelector('.kpis-overview')).not.toBeNull());
    const heading = view.querySelector('h1');
    finish?.({ ok: true, json: async () => ({ constituents: [{ target: .5 }, { target: .5 }, { target: 0 }] }) });
    await vi.waitFor(() => expect(view.querySelector('[data-overview-constituents]')?.textContent).toBe('2'));
    expect(view.querySelector('h1')).toBe(heading);
  });

  it('shows all-time developer commits and the number of sub sectors represented', async () => {
    const view = document.createElement('main');
    const tip = document.createElement('div');
    const pending = new Promise(() => {});
    const fetch = vi.fn((url: string) => url.includes('/api/public/') || url.includes('canton-index-history')
      ? pending
      : Promise.resolve({ ok: true, json: async () => snapshot(url) }));
    runInNewContext(script, {
      document: { querySelector: (s: string) => s === '#view' ? view : s === '#tip' ? tip : null, addEventListener: () => {} },
      window: {}, CIH: { hash: '#/', abs: (u: string) => `/canton/${u}`, listen: vi.fn(), scroller: { scrollTo: vi.fn() } },
      fetch, AbortSignal, URLSearchParams, URL, setTimeout, clearTimeout,
    });
    await vi.waitFor(() => expect(view.querySelector('.kpis-overview')).not.toBeNull());

    const github = snapshot('/canton/data/github.json');
    const allTime = github.repos.reduce((a: number, r: any) => a + (r.analysis?.windows?.all?.commits ?? 0), 0);
    const registry = snapshot('/canton/data/registry.json');
    const categories = new Set(registry.projects.flatMap((p: any) => p.categories ?? []));

    const commitsCard = [...view.querySelectorAll('.kpi')].find(k => k.querySelector('span')?.textContent === 'Developer Commits');
    expect(commitsCard?.querySelector('b')?.textContent).toBe(allTime.toLocaleString('en-US'));
    expect(commitsCard?.textContent).not.toContain('1y');

    const sectorCard = [...view.querySelectorAll('.kpi')].find(k => k.querySelector('span')?.textContent === 'Sub Sectors');
    expect(sectorCard?.querySelector('b')?.textContent).toBe(String(categories.size));
  });
});
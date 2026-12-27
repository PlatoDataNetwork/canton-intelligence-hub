import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createExplorerProxy } from '@/lib/explorer-proxy';

afterEach(() => { document.body.innerHTML = ''; vi.useRealTimers(); });

const snapshot = JSON.parse(readFileSync('public/canton/data/explorer-startup.json', 'utf8'));

describe('Explorer first-screen loading', () => {
  it('preserves the Dev Fund observation date and validates bounded requests', async () => {
    const at = '2026-12-08T06:42:00Z';
    const read = createExplorerProxy({capturedAt:at,data:{'dev-fund':{total_beneficiaries:36}}},vi.fn(),()=>Date.parse(at)+86400000);
    const result=await read(new Request('https://example.test/api/public/explorer?p=dev-fund'),undefined);
    expect(result.headers.get('X-Observed-At')).toBe('2026-12-08T06:42:00.000Z');
    expect(result.headers.get('X-Stale')).toBe('1');
    expect((await result.json()).total_beneficiaries).toBe(36);
    expect((await read(new Request('https://example.test/api/public/explorer?p=dev-fund/grants&limit=501'),'test')).status).toBe(400);
    expect((await read(new Request('https://example.test/api/public/explorer?p=svs/rewards&window=invalid'),'test')).status).toBe(400);
  });
  it('shows real snapshot totals and transfers while all live requests are pending', async () => {
    const view = document.createElement('main'); document.body.append(view);
    const host: { CantonExplorer?: { render: (args: unknown) => void; destroy: () => void } } = {};
    const fetchMock = vi.fn((url: string) => url.includes('explorer-startup') ? Promise.resolve({ ok: true, json: async () => snapshot }) : new Promise(() => {}));
    runInNewContext(readFileSync('public/canton/explorer.js', 'utf8'), { window: host, document, fetch: fetchMock, AbortSignal, AbortController, setTimeout, clearTimeout });
    try {
      host.CantonExplorer?.render({ view, esc: (v: unknown) => String(v ?? '') });
      await vi.waitFor(() => expect(view.querySelectorAll('#cxFeed [data-id]')).toHaveLength(snapshot.data.transfers.transfers.length));
      expect(view.querySelectorAll('#cxStats b')[1]?.textContent).toBe(Number(snapshot.data.stats.total_transaction).toLocaleString('en-US'));
      expect(view.querySelectorAll('#cxSpark i')).toHaveLength(snapshot.data['stats/tx-history'].history.length);
      expect(fetchMock).toHaveBeenCalledWith('/api/public/explorer?p=stats', expect.anything());
    } finally { host.CantonExplorer?.destroy(); }
  });

  it('keeps observed totals on rate limits and shares the cooldown across endpoints', async () => {
    const fetchMock = vi.fn(async () => new Response('', { status: 429 }));
    const read = createExplorerProxy(snapshot, fetchMock, () => Date.parse(snapshot.capturedAt) + 86400000);
    const stats = await read(new Request('https://example.test/api/public/explorer?p=stats'), 'test');
    expect((await stats.json()).total_transaction).toBe(snapshot.data.stats.total_transaction);
    expect(stats.headers.get('X-Stale')).toBe('1');
    expect(stats.headers.get('X-Observed-At')).toBe(new Date(snapshot.capturedAt).toISOString());
    const transfers = await read(new Request('https://example.test/api/public/explorer?p=transfers&limit=25'), 'test');
    expect((await transfers.json()).transfers[0].id).toBe(snapshot.data.transfers.transfers[0].id);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('deduplicates concurrent reads to reduce upstream traffic', async () => {
    let resolve: ((r: Response) => void) | undefined;
    const fetchMock = vi.fn(() => new Promise<Response>(r => { resolve = r; }));
    const read = createExplorerProxy({ capturedAt: snapshot.capturedAt, data: {} }, fetchMock);
    const req = new Request('https://example.test/api/public/explorer?p=stats');
    const a = read(req, 'test'), b = read(req, 'test');
    resolve?.(Response.json({ total_transaction: 605937431 }));
    expect((await (await a).json()).total_transaction).toBe(605937431);
    expect((await (await b).json()).total_transaction).toBe(605937431);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('retries totals after a failed initial request', async () => {
    vi.useFakeTimers();
    const view = document.createElement('main'); document.body.append(view);
    const host: { CantonExplorer?: { render: (args: unknown) => void; destroy: () => void } } = {};
    let statsCalls = 0;
    const fetchMock = vi.fn(async (url: string) => {
      if (url.includes('explorer-startup')) return { ok: true, json: async () => snapshot };
      if (url.endsWith('p=stats')) { statsCalls++; return { ok: statsCalls > 1, headers: new Headers(), json: async () => statsCalls > 1 ? { ...snapshot.data.stats, total_transaction: 606000000 } : { error: 'Busy' } }; }
      return { ok: true, headers: new Headers(), json: async () => ({ transfers: [], rounds: [], history: [], validators: [], vote_requests: [] }) };
    });
    runInNewContext(readFileSync('public/canton/explorer.js', 'utf8'), { window: host, document, fetch: fetchMock, AbortSignal, AbortController, setTimeout, clearTimeout });
    try {
      host.CantonExplorer?.render({ view, esc: (v: unknown) => String(v ?? '') });
      await vi.advanceTimersByTimeAsync(15001);
      expect(statsCalls).toBe(2);
      expect(view.querySelectorAll('#cxStats b')[1]?.textContent).toBe('606,000,000');
    } finally { host.CantonExplorer?.destroy(); }
  });
});
type Host = { CantonExplorer?: { render: (args: unknown) => void; destroy: (only?: unknown) => void; isLive: () => boolean }; CantonPageHead?: (o: { primary: string }) => string };
const TRANSFER = { id: 42, created_at: new Date().toISOString(), sender_address: 'alice::1', receiver_address: 'bob::2', amount: 12.5 };
function start(reply: (url: string) => unknown, hostExtras: Partial<Host> = {}) {
  const view = document.createElement('main'); document.body.append(view);
  const host: Host = { ...hostExtras };
  const fetchMock = vi.fn((url: string) => Promise.resolve(reply(url)));
  runInNewContext(readFileSync('public/canton/explorer.js', 'utf8'), { window: host, document, fetch: fetchMock, AbortSignal, AbortController, setTimeout, clearTimeout });
  return { view, host, fetchMock, api: host.CantonExplorer! };
}
const answer = (body: unknown, headers: Record<string, string> = {}) => ({ ok: true, headers: new Headers(headers), json: async () => body });
const empty = { transfers: [], transactions: [], rounds: [], history: [], validators: [], vote_requests: [] };

describe('Explorer shared by its page and the Network tab', () => {
  it('leaves the big page header out when embedded, and keeps everything else', () => {
    const head = (o: { primary: string }) => `<header class="site-page-head"><h1>${o.primary}</h1></header>`;
    const page = start(() => new Promise(() => {}), { CantonPageHead: head });
    page.api.render({ view: page.view, esc: (v: unknown) => String(v ?? '') });
    expect(page.view.querySelector('.site-page-head h1')?.textContent).toBe('Canton Explorer.');
    const ids = [...page.view.querySelectorAll('[id]')].map(e => e.id).sort();
    page.api.destroy();
    const tab = start(() => new Promise(() => {}), { CantonPageHead: head });
    try {
      tab.api.render({ view: tab.view, esc: (v: unknown) => String(v ?? ''), embedded: true });
      expect(tab.view.querySelector('.site-page-head')).toBeNull();
      expect(tab.view.querySelector('h1')).toBeNull();
      expect(tab.view.querySelector('.cx-root.cx-embedded')).not.toBeNull();
      expect([...tab.view.querySelectorAll('[id]')].map(e => e.id).sort()).toEqual(ids);
      for (const id of ['cxFresh', 'cxStats', 'cxSpark', 'cxQ', 'cxPause', 'cxLive', 'cxFeed', 'cxSide', 'cxFlow', 'cxVal', 'cxGov', 'cxRounds']) expect(tab.view.querySelector('#' + id)).not.toBeNull();
      expect(tab.view.querySelectorAll('.cx-tab[data-t]')).toHaveLength(2);
      expect(tab.view.querySelectorAll('[data-span]')).toHaveLength(5);
    } finally { tab.api.destroy(); }
  });

  it('leaves no timers, requests, listeners or markup behind when it is closed', async () => {
    vi.useFakeTimers();
    const added = vi.spyOn(document, 'addEventListener'), removed = vi.spyOn(document, 'removeEventListener');
    const x = start(() => new Promise(() => {}));
    x.api.render({ view: x.view, esc: (v: unknown) => String(v ?? ''), embedded: true });
    expect(vi.getTimerCount()).toBeGreaterThan(0);
    const other = document.createElement('div');
    x.api.destroy(other);
    expect(x.view.querySelector('.cx-root')).not.toBeNull();
    x.api.destroy(x.view);
    expect(vi.getTimerCount()).toBe(0);
    expect(x.view.querySelector('.cx-root')).toBeNull();
    expect(removed.mock.calls.filter(c => c[0] === 'visibilitychange')).toHaveLength(added.mock.calls.filter(c => c[0] === 'visibilitychange').length);
    const calls = x.fetchMock.mock.calls.length;
    await vi.advanceTimersByTimeAsync(120_000);
    expect(x.fetchMock.mock.calls.length).toBe(calls);
    added.mockRestore(); removed.mockRestore();
  });

  it('polls once however often it is reopened', async () => {
    vi.useFakeTimers();
    const x = start(url => answer(url.includes('explorer-startup') ? snapshot : { ...empty, transfers: [TRANSFER] }, { 'X-Observed-At': new Date().toISOString() }));
    try {
      for (let i = 0; i < 3; i++) x.api.render({ view: x.view, esc: (v: unknown) => String(v ?? ''), embedded: i % 2 === 0 });
      await vi.advanceTimersByTimeAsync(100);
      expect(x.view.querySelectorAll('.cx-root')).toHaveLength(1);
      const before = x.fetchMock.mock.calls.filter(c => String(c[0]).includes('p=transfers')).length;
      await vi.advanceTimersByTimeAsync(12_000);
      expect(x.fetchMock.mock.calls.filter(c => String(c[0]).includes('p=transfers')).length).toBe(before + 1);
    } finally { x.api.destroy(); }
  });

  it('shows LIVE only while the newest data is recent', async () => {
    const x = start(url => url.includes('explorer-startup') ? answer(snapshot) : answer({ ...empty, ...snapshot.data.stats, transfers: [TRANSFER] }, { 'X-Observed-At': new Date().toISOString() }));
    try {
      x.api.render({ view: x.view, esc: (v: unknown) => String(v ?? '') });
      expect(x.view.querySelector('#cxLive')?.textContent).toBe('Connecting…');
      await vi.waitFor(() => expect(x.view.querySelector('#cxLive')?.textContent).toBe('LIVE'));
      expect(x.api.isLive()).toBe(true);
      expect(x.view.querySelector('#cxLive')?.classList.contains('off')).toBe(false);
      // Live rows replace the saved copy; the two are never shown together.
      await vi.waitFor(() => expect(x.view.querySelectorAll('#cxFeed [data-id]')).toHaveLength(1));
      expect(x.view.querySelector('.cx-saved')).toBeNull();
      expect(x.view.querySelector('#cxFlow')?.textContent).toContain('From the 1 transfers in the feed');
    } finally { x.api.destroy(); }
  });

  it('says when it was last updated, with the real date, when only the saved copy answers', async () => {
    const at = new Date(snapshot.capturedAt).toISOString();
    const x = start(url => url.includes('explorer-startup') ? answer(snapshot) : url.includes('p=transfers') ? answer(snapshot.data.transfers, { 'X-Observed-At': at, 'X-Stale': '1' }) : answer({ ...empty, ...snapshot.data.stats }, { 'X-Observed-At': at, 'X-Stale': '1' }));
    try {
      x.api.render({ view: x.view, esc: (v: unknown) => String(v ?? '') });
      await vi.waitFor(() => expect(x.view.querySelector('#cxLive')?.textContent).toMatch(/^Last updated /));
      expect(x.api.isLive()).toBe(false);
      expect(x.view.querySelector('#cxLive i')).toBeNull();
      expect(x.view.querySelector('#cxLive')?.textContent).toContain(String(new Date(at).getFullYear()));
      await vi.waitFor(() => expect(x.view.querySelector('.cx-saved')?.textContent).toMatch(/^Saved copy from .*not live/));
      expect(x.view.querySelectorAll('#cxFeed [data-id]')).toHaveLength(snapshot.data.transfers.transfers.length);
      expect(x.view.querySelector('#cxFeed .t')?.textContent).not.toMatch(/h ago$/);
      expect(x.view.querySelector('#cxFlow h3')?.textContent).toBe('Saved flow');
      expect(x.view.querySelector('#cxFresh')?.textContent).toContain('saved copy');
    } finally { x.api.destroy(); }
  });

  it('opens a record from the keyboard', async () => {
    const x = start(url => url.includes('explorer-startup') ? answer(snapshot) : answer({ ...empty, transfers: [TRANSFER] }, { 'X-Observed-At': new Date().toISOString() }));
    try {
      x.api.render({ view: x.view, esc: (v: unknown) => String(v ?? ''), embedded: true });
      await vi.waitFor(() => expect(x.view.querySelectorAll('#cxFeed [data-id]')).toHaveLength(1));
      const row = x.view.querySelector<HTMLElement>('#cxFeed [data-id]')!;
      expect(row.tabIndex).toBe(0);
      x.view.querySelector('#cxSide')!.innerHTML = '';
      row.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
      expect(x.view.querySelector('#cxSide')?.textContent).toContain('alice::1');
    } finally { x.api.destroy(); }
  });
});

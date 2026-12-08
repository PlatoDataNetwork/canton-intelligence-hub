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
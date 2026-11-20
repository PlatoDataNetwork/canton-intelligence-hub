import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => { document.body.innerHTML = ''; });

describe('Classic Index startup', () => {
  it('renders current index data before optional comparison history resolves', async () => {
    const view = document.createElement('main');
    document.body.append(view);
    const windowMock: { CantonIndex?: { render: (args: unknown) => void }; CipChart: unknown; CipNav: unknown } = {
      CipChart: { mount: vi.fn(), color: () => '', },
      CipNav: { model: () => null },
    };
    const d = { constituents: [], series: [{ d: '2026-11-13', v: 1000 }], currentLevel: 950, skipped: [], nextRebalance: '2026-11-19T00:00:00Z', lastRebalance: '2026-11-18', generated: '2026-11-18' };
    const fetch = vi.fn((url: string) => url.includes('history') ? new Promise(() => {}) : Promise.resolve({ ok: true, json: async () => d }));
    runInNewContext(readFileSync('public/canton/canton-index.js', 'utf8'), {
      window: windowMock, document, fetch, AbortSignal, CIH: { abs: (u: string) => `/canton/${u}` },
      ResizeObserver: class { observe() {} disconnect() {} }, Event,
    });
    windowMock.CantonIndex?.render({ view, esc: (value: unknown) => String(value) });
    await vi.waitFor(() => expect(view.querySelector('.ix-summary .ix-stat b')?.textContent).toBe('950.00'));
    expect(fetch).toHaveBeenCalledWith('/api/public/canton-index', expect.objectContaining({ signal: expect.anything() }));
  });
  it('keeps cached prices available for repeated reads during a slow refresh', async () => {
    const payload = { currentLevel: 973.12, constituents: [], generated: '2026-11-20T08:23:00Z' };
    const fetch = vi.fn(() => new Promise(() => {}));
    const windowMock: { CantonIndex?: { load: () => Promise<typeof payload> } } = {};
    runInNewContext(readFileSync('public/canton/canton-index.js', 'utf8'), {
      window: windowMock, fetch, AbortSignal,
      localStorage: { getItem: () => JSON.stringify({ payload }) },
    });
    expect((await windowMock.CantonIndex?.load())?.currentLevel).toBe(973.12);
    expect((await windowMock.CantonIndex?.load())?.currentLevel).toBe(973.12);
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});
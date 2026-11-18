import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => { document.body.innerHTML = ''; });

describe('Ready observations survive slow refreshes', () => {
  it('renders expired company observations before the market refresh finishes', async () => {
    const script = readFileSync('public/canton/company.js', 'utf8');
    const start = script.indexOf('  async function loadMarket('), end = script.indexOf('  function bindMarketPeriod()', start);
    const market = new Map([['chainlink', { data: { current_price: 12 }, fetched: 0 }]]);
    const mount = document.createElement('section'); document.body.append(mount);
    const fetchJson = vi.fn(() => new Promise(() => {}));
    const state = { companyTab: 'market', marketDays: 365 };
    runInNewContext(script.slice(start, end) + '\nloadMarket({id:"chainlink"}, mount, 1);', {
      C: { id: 'chainlink', state, h: {} }, cache: { market, chart: new Map() }, renderVersion: 1, selectedAssets: {}, MARKET_ASSETS: { chainlink: { id: 'chainlink' } },
      mount, fetchJson, marketHtml: (m: { current_price: number }) => String(m.current_price), bindMarketPeriod: vi.fn(),
    });
    expect(mount.textContent).toBe('12');
    expect(fetchJson).toHaveBeenCalledTimes(1);
  });

  it('paints previously read calendar events while the next read is pending', async () => {
    const host: { CantonCalendar?: { render: (args: unknown) => Promise<void>; destroy: () => void } } = {};
    const snapshot = { checkedAt: '2026-11-18T08:00:00Z', sources: [{ name: 'Canton Network', url: 'https://example.test', ok: true, checkedAt: '2026-11-18T08:00:00Z' }], events: [] };
    let calls = 0;
    runInNewContext(readFileSync('public/canton/calendar.js', 'utf8'), {
      window: host, document, location: { origin: 'https://example.test' }, innerWidth: 1280, AbortController, setInterval, clearInterval,
      fetch: () => ++calls === 1 ? Promise.resolve({ json: async () => snapshot }) : new Promise(() => {}),
    });
    const view = document.createElement('main'); document.body.append(view);
    try {
      await host.CantonCalendar?.render({ view, esc: (s: unknown) => String(s) });
      host.CantonCalendar?.destroy();
      void host.CantonCalendar?.render({ view, esc: (s: unknown) => String(s) });
      expect(view.querySelector('.cal-month')).not.toBeNull();
      expect(calls).toBe(2);
    } finally { host.CantonCalendar?.destroy(); }
  });
});
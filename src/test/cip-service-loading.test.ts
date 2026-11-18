import { afterEach, expect, it, vi } from 'vitest';
import { fetchQuotes, fetchChart } from '@/sip/lib/yahoo';

afterEach(() => vi.unstubAllGlobals());

it('reads quotes through the working same-origin service', async () => {
  const fetchMock = vi.fn(async (_url: string, _options?: RequestInit) => Response.json({ quotes: [{ symbol: 'BTC-USD', regularMarketPrice: 90000 }] }));
  vi.stubGlobal('fetch', fetchMock);
  expect((await fetchQuotes(['BTC-USD']))[0]?.regularMarketPrice).toBe(90000);
  expect(fetchMock.mock.calls[0]?.[0]).toBe('/api/public/sip/td-quotes?symbols=BTC-USD');
});

it('reads charts through the working same-origin service', async () => {
  const fetchMock = vi.fn(async (_url: string, _options?: RequestInit) => Response.json({ symbol: 'BTC-USD', candles: [{ t: 1794988800, c: 90000 }] }));
  vi.stubGlobal('fetch', fetchMock);
  expect((await fetchChart('BTC-USD', '1y', '1d')).candles[0]?.c).toBe(90000);
  expect(fetchMock.mock.calls[0]?.[0]).toBe('/api/public/sip/td-chart?symbol=BTC-USD&range=1y&interval=1d');
});
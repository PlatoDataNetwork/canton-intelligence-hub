const TTL: Record<string, number> = { stats: 60, transactions: 10, transfers: 10, rounds: 30, validators: 300, search: 60, governance: 300, prices: 60, 'stats/tx-history': 1800, svs: 300, 'svs/rewards': 300, 'dev-fund': 300, 'dev-fund/beneficiaries': 300, 'dev-fund/grants': 300 };
const HEADERS = { 'Access-Control-Allow-Origin': '*', 'Content-Type': 'application/json' };
type Entry = { at: number; body: string };

export type ExplorerQuery = { p: string; qs: URLSearchParams; ttl: number };
/** The allow-list and parameter checks, run before anything is read or forwarded. Returns the refusal, or the validated query only. */
export function explorerQuery(u: URL): ExplorerQuery | Response {
  const p = u.searchParams.get('p') || '', ttl = TTL[p];
  if (!ttl) return Response.json({ error: 'Unknown data set.' }, { status: 400, headers: HEADERS });
  if (p.startsWith('dev-fund') || p.startsWith('svs')) {
    const limit = u.searchParams.get('limit'), cursor = u.searchParams.get('cursor_id'), window = u.searchParams.get('window'), status = u.searchParams.get('status'), direction = u.searchParams.get('direction');
    if ((limit !== null && (!/^\d+$/.test(limit) || Number(limit) < 1 || Number(limit) > 500)) || (cursor !== null && (!/^\d+$/.test(cursor) || !Number.isSafeInteger(Number(cursor)))) || (window !== null && !['24h','7d','30d','all'].includes(window)) || (status !== null && !['allocated','minted','withdrawn','expired','rejected'].includes(status)) || (direction !== null && !['next','previous'].includes(direction))) return Response.json({ error: 'Invalid data filter.' }, { status: 400, headers: HEADERS });
  }
  const qs = new URLSearchParams();
  for (const k of ['limit', 'cursor', 'q', 'window', 'cursor_id', 'direction', 'status']) { const v = u.searchParams.get(k); if (v) qs.set(k, v.slice(0, 200)); }
  return { p, qs, ttl };
}

/** Share concurrent reads and back off across endpoints when Lighthouse is busy. */
export function createExplorerProxy(seed: { capturedAt: string; data: Record<string, unknown> }, fetcher: typeof fetch = fetch, now = Date.now) {
  const cache = new Map<string, Entry>();
  const pending = new Map<string, Promise<Response>>();
  let retryAt = 0;
  for (const [p, data] of Object.entries(seed.data)) {
    const suffix = p === 'transfers' ? 'limit=25' : p === 'rounds' ? 'limit=12' : p === 'stats/tx-history' ? 'window=6m' : p === 'svs/rewards' ? 'window=30d' : p === 'dev-fund/beneficiaries' || p === 'dev-fund/grants' ? 'limit=100' : '';
    cache.set(`${p}?${suffix}`, { at: Date.parse(seed.capturedAt), body: JSON.stringify(data) });
  }
  const answer = (hit: Entry, ttl: number, stale = false) => new Response(hit.body, { headers: {
    ...HEADERS, 'X-Observed-At': new Date(hit.at).toISOString(),
    'Cache-Control': stale ? 'no-store' : `public, max-age=${Math.max(0, Math.floor(ttl - (now() - hit.at) / 1000))}`,
    ...(stale ? { 'X-Stale': '1' } : {}),
  } });
  return async (request: Request, apiKey: string | undefined): Promise<Response> => {
    const asked = explorerQuery(new URL(request.url));
    if (asked instanceof Response) return asked;
    const { p, qs, ttl } = asked;
    const key = `${p}?${qs}`, hit = cache.get(key);
    if (hit && now() - hit.at < ttl * 1000) return answer(hit, ttl);
    const unavailable = () => hit ? answer(hit, ttl, true) : Response.json({ error: 'The network data service is busy. Retrying shortly.' }, { status: 503, headers: { ...HEADERS, 'Retry-After': '15', 'Cache-Control': 'no-store' } });
    if (!apiKey || now() < retryAt) return unavailable();
    const existing = pending.get(key);
    if (existing) return (await existing).clone();
    const work = (async () => {
      try {
        const response = await fetcher(`https://lighthouse.cantonloop.com/api/${p}?${qs}`, { headers: { Authorization: `Bearer ${apiKey}` }, signal: AbortSignal.timeout(8000) });
        if (!response.ok) { if (response.status === 429) retryAt = now() + 15_000; return unavailable(); }
        const entry = { at: now(), body: await response.text() };
        cache.set(key, entry);
        if (cache.size > 300) { const oldest = cache.keys().next().value; if (oldest) cache.delete(oldest); }
        return answer(entry, ttl);
      } catch { return unavailable(); }
    })();
    pending.set(key, work);
    try { return (await work).clone(); } finally { pending.delete(key); }
  };
}
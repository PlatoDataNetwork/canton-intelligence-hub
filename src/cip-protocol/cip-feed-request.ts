/** Share price reads across the hero, ticker and constituent panels. */
export function createPriceReader<T>(read: () => Promise<T | null>, now = Date.now) {
  let latest: T | null = null;
  let receivedAt = -Infinity;
  let pending: Promise<T | null> | null = null;
  return () => {
    if (latest && now() - receivedAt < 5_000) return Promise.resolve(latest);
    if (pending) return pending;
    pending = read().then(value => {
      if (value) { latest = value; receivedAt = now(); }
      return value;
    }).finally(() => { pending = null; });
    return pending;
  };
}

export const requestCipIndex = createPriceReader(async () => {
  const response = await fetch('/api/public/canton-index', { signal: AbortSignal.timeout(10_000) });
  return response.ok ? response.json() : null;
});
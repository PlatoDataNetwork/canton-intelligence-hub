/** Share price reads across the hero, ticker and constituent panels. */
export function createPriceReader<T>(read: () => Promise<T | null>, now = Date.now) {
  let latest: T | null = null;
  let receivedAt = -Infinity;
  let pending: Promise<T | null> | null = null;
  let liveAt = -Infinity;
  return () => {
    if (latest && now() - receivedAt < 5_000) return Promise.resolve(latest);
    if (pending) return pending;
    pending = read().then(value => {
      // An archived (liveError) reply never replaces a live reading under 10 minutes old,
      // so no surface jumps back to the previous daily close on a provider miss.
      const archived = !!(value as { liveError?: boolean } | null)?.liveError;
      if (value && archived && latest && now() - liveAt < 600_000) { receivedAt = now(); return latest; }
      if (value) { latest = value; receivedAt = now(); if (!archived) liveAt = now(); }
      return value;
    }).finally(() => { pending = null; });
    return pending;
  };
}

/* The first read of each page load asks the server to wait for a live refresh
 * (`fresh=1`) so prices update as soon as the page opens; later polls reuse the
 * shared cache window. */
let firstRead = true;
export const requestCipIndex = createPriceReader(async () => {
  const url = firstRead ? '/api/public/canton-index?fresh=1' : '/api/public/canton-index';
  firstRead = false;
  const response = await fetch(url, { signal: AbortSignal.timeout(10_000) });
  return response.ok ? response.json() : null;
});
/** Manual refresh: always asks the server to wait for live quotes. */
export async function refreshCipIndex() {
  const response = await fetch('/api/public/canton-index?fresh=1', { signal: AbortSignal.timeout(15_000) });
  return response.ok ? response.json() : null;
}

/* The daily job refreshes once per day; allow a margin before treating saved data as missing. */
export const SNAPSHOT_MAX_AGE_MS = 36 * 60 * 60 * 1000;

export function isSnapshotUsable(fetchedAt: string | undefined, now: number): boolean {
  if (!fetchedAt) return false;
  const at = Date.parse(fetchedAt);
  return Number.isFinite(at) && now - at < SNAPSHOT_MAX_AGE_MS;
}

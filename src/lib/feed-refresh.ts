/** Refresh visible readers without blanking their current content or overlapping reads. */
export const FEED_REFRESH_MS = 60_000;

export function mergeFeedItems<T extends { id: string }>(current: T[], incoming: T[]) {
  return [...new Map([...current, ...incoming].map((item) => [item.id, item])).values()];
}

/** Fast completed drops and the slower full archive have independent deadlines. */
export function watchFeedItems<T extends { id: string }>(receive: (items: T[], partial: boolean) => void) {
  let active = true;
  let recent: T[] = [];
  const read = async (partial: boolean) => {
    const response = await fetch("/api/public/feed-items" + (partial ? "?updates=1" : "?all=1"), {
      cache: "no-cache", signal: AbortSignal.timeout(partial ? 10_000 : 30_000),
    });
    if (!response.ok) return;
    const data = await response.json();
    if (!active || !Array.isArray(data.items)) return;
    if (partial) recent = mergeFeedItems(recent, data.items as T[]);
    receive(partial ? data.items as T[] : mergeFeedItems(data.items as T[], recent), partial);
  };
  const stop = startFeedRefresh(() => read(true));
  void read(false).catch(() => { /* Fast updates continue even if the archive misses. */ });
  return () => { active = false; stop(); };
}

export function startFeedRefresh(read: () => Promise<unknown>, doc: Document = document) {
  let stopped = false;
  let pending = false;
  const refresh = async () => {
    if (stopped || pending || doc.hidden) return;
    pending = true;
    try { await read(); } catch { /* Keep the last successful content. */ }
    finally { pending = false; }
  };
  const visible = () => { if (!doc.hidden) void refresh(); };
  const timer = setInterval(() => void refresh(), FEED_REFRESH_MS);
  doc.addEventListener("visibilitychange", visible);
  void refresh();
  return () => { stopped = true; clearInterval(timer); doc.removeEventListener("visibilitychange", visible); };
}
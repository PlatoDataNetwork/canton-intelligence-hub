/**
 * Runs `task` after the response is sent when the Worker runtime supports it
 * (scheduler hangs up ~4.5s, which would otherwise kill long AI writes).
 * Falls back to awaiting the task in environments without waitUntil (dev).
 * `detach: true` is for side work that must never hold the answer back (a kicked-off refresh): without
 * waitUntil the task is started and left to finish on its own instead of being awaited.
 */
export async function runInBackground<T>(task: () => Promise<T>, opts: { detach?: boolean } = {}): Promise<{ background: true } | T> {
  try {
    const mod = (await import(/* @vite-ignore */ "cloudflare:workers" as string)) as { waitUntil?: (p: Promise<unknown>) => void };
    if (typeof mod.waitUntil === "function") {
      mod.waitUntil(task().catch((e) => console.error("background task failed", e)));
      return { background: true };
    }
  } catch {
    /* not on Workers */
  }
  if (opts.detach) { void task().catch((e) => console.error("background task failed", e)); return { background: true }; }
  return task();
}

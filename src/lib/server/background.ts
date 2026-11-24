/**
 * Runs `task` after the response is sent when the Worker runtime supports it
 * (scheduler hangs up ~4.5s, which would otherwise kill long AI writes).
 * Falls back to awaiting the task in environments without waitUntil (dev).
 */
export async function runInBackground<T>(task: () => Promise<T>): Promise<{ background: true } | T> {
  try {
    const mod = (await import(/* @vite-ignore */ "cloudflare:workers" as string)) as { waitUntil?: (p: Promise<unknown>) => void };
    if (typeof mod.waitUntil === "function") {
      mod.waitUntil(task().catch((e) => console.error("background task failed", e)));
      return { background: true };
    }
  } catch {
    /* not on Workers */
  }
  return task();
}

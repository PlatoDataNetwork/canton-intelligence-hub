// Short-lived cache for expensive public answers. Callers must check the API key first: only the
// answer is shared, never the permission to read it. A slightly old copy is served at once while a
// new one is built in the background. Shared by every site as an identical file.

type Entry = { at: number; body: string; headers: Record<string, string> };
const FRESH_MS = 60_000, STALE_MS = 10 * 60_000, MAX_ENTRIES = 40, MAX_MEMORY_CHARS = 1_000_000;
const memory = new Map<string, Entry>();
const edge = () => (globalThis as { caches?: { default?: Cache } }).caches?.default;
const edgeKey = (key: string) => new Request(`https://api-cache.internal/${encodeURIComponent(key)}`);

function remember(key: string, entry: Entry) {
  if (entry.body.length > MAX_MEMORY_CHARS) return;
  memory.delete(key);
  memory.set(key, entry);
  if (memory.size > MAX_ENTRIES) memory.delete(memory.keys().next().value as string);
}

async function read(key: string): Promise<Entry | null> {
  const held = memory.get(key);
  if (held && Date.now() - held.at < FRESH_MS) return held;
  const hit = await edge()?.match(edgeKey(key)).catch(() => undefined);
  const stored = hit ? await hit.json().catch(() => null) as Entry | null : null;
  const best = stored && (!held || stored.at > held.at) ? stored : held ?? null;
  if (!best || Date.now() - best.at >= STALE_MS) return null;
  remember(key, best);
  return best;
}

async function write(key: string, response: Response): Promise<Entry> {
  const entry = { at: Date.now(), body: await response.text(), headers: Object.fromEntries(response.headers) };
  remember(key, entry);
  await edge()?.put(edgeKey(key), new Response(JSON.stringify(entry), { headers: { "Content-Type": "application/json", "Cache-Control": `public, max-age=${STALE_MS / 1000}` } })).catch(() => {});
  return entry;
}

/** `build` says keep: false when the answer must not be reused, for example when a dataset was unreadable. */
export async function cachedAnswer(key: string, build: () => Promise<{ response: Response; keep: boolean }>): Promise<Response> {
  const entry = await read(key);
  if (entry) {
    if (Date.now() - entry.at >= FRESH_MS) {
      // Claim the refresh so simultaneous requests don't all rebuild the same answer.
      remember(key, { ...entry, at: Date.now() - FRESH_MS + 15_000 });
      const refresh = async () => { const { response, keep } = await build(); if (keep) await write(key, response); };
      const { runInBackground } = await import("@/lib/server/background");
      await runInBackground(() => refresh().catch((e) => console.error("Answer refresh failed", e instanceof Error ? e.message : "Unknown failure")));
    }
    return new Response(entry.body, { status: 200, headers: entry.headers });
  }
  const { response, keep } = await build();
  if (!keep || response.status !== 200) return response;
  const saved = await write(key, response);
  return new Response(saved.body, { status: 200, headers: saved.headers });
}

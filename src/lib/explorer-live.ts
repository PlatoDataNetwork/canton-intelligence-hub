import { explorerQuery } from "./explorer-proxy";

/**
 * Live chain data for every host. A host with a working Lighthouse key answers from its own cached proxy. A host
 * without one (the custom domain) or with only an old copy reads the Lovable host's public route instead, and
 * falls back to its own snapshot only when both fail. The request is checked first, only the checked query is
 * forwarded, and a forwarded request is never forwarded again.
 */
export const EXPLORER_UPSTREAM = "https://canton-signals.lovable.app/api/public/explorer";
export const EXPLORER_HOP = "x-explorer-hop";
const HEADERS = { "Access-Control-Allow-Origin": "*", "Content-Type": "application/json" };

type Reader = (request: Request, apiKey: string | undefined) => Promise<Response>;
type Copy = { at: number; read: number; body: string; stale: boolean };
type Options = { upstream?: string; fetcher?: typeof fetch; now?: () => number; timeoutMs?: number };

export function createLiveExplorer(local: Reader, options: Options = {}): Reader {
  const upstream = new URL(options.upstream ?? EXPLORER_UPSTREAM), fetcher = options.fetcher ?? fetch, now = options.now ?? Date.now, timeoutMs = options.timeoutMs ?? 7_000;
  const kept = new Map<string, Copy>(), pending = new Map<string, Promise<Copy | null>>(), retryAt = new Map<string, number>();

  const send = (c: Copy, seconds: number, stale: boolean) => new Response(c.body, { headers: {
    ...HEADERS, "X-Observed-At": new Date(c.at).toISOString(), "X-Explorer-Source": "relay",
    "Cache-Control": stale ? "no-store" : `public, max-age=${Math.max(0, Math.floor(seconds - (now() - c.read) / 1000))}`,
    ...(stale ? { "X-Stale": "1" } : {}),
  } });

  async function away(key: string, seconds: number): Promise<{ copy: Copy; fresh: boolean } | null> {
    const hit = kept.get(key);
    // A fresh answer is reused for a few seconds; an older copy from the other host is asked for again almost at once.
    if (hit && now() - hit.read < (hit.stale ? Math.min(5, seconds) : seconds) * 1000) return { copy: hit, fresh: true };
    const older = () => (hit ? { copy: hit, fresh: false } : null);
    if ((retryAt.get(key) ?? 0) > now()) return older();
    let work = pending.get(key);
    if (!work) {
      work = (async (): Promise<Copy | null> => {
        try {
          const r = await fetcher(`${upstream.origin}${upstream.pathname}?${key}`, { headers: { [EXPLORER_HOP]: "1", Accept: "application/json" }, signal: AbortSignal.timeout(timeoutMs) });
          if (!r.ok) return null;
          const body = await r.text(), at = Date.parse(r.headers.get("X-Observed-At") ?? "");
          JSON.parse(body);
          return { at: Number.isFinite(at) ? at : now(), read: now(), body, stale: r.headers.get("X-Stale") === "1" };
        } catch { return null; }
      })();
      pending.set(key, work);
      void work.finally(() => pending.delete(key));
    }
    const got = await work;
    if (!got) { retryAt.set(key, now() + 5_000); return older(); }
    kept.delete(key); kept.set(key, got);
    if (kept.size > 300) { const first = kept.keys().next().value; if (first !== undefined) kept.delete(first); }
    if (retryAt.size > 300) retryAt.clear();
    return { copy: got, fresh: true };
  }

  return async (request, apiKey) => {
    const u = new URL(request.url), asked = explorerQuery(u);
    if (asked instanceof Response) return asked;
    const here = await local(request, apiKey);
    if (here.ok && here.headers.get("X-Stale") !== "1") return here;
    // The Lovable host is the last stop, and a request that was already forwarded stops here too.
    if (u.hostname === upstream.hostname || request.headers.get(EXPLORER_HOP)) return here;
    const query = new URLSearchParams({ p: asked.p, ...Object.fromEntries(asked.qs) }).toString(), seconds = Math.min(asked.ttl, 30);
    const there = await away(query, seconds);
    const hereAt = here.ok ? Date.parse(here.headers.get("X-Observed-At") ?? "") || 0 : 0;
    if (!there || (here.ok && there.copy.at <= hereAt)) return here;
    return send(there.copy, seconds, there.copy.stale || !there.fresh);
  };
}

// Which catalogued AI or search crawler made a request, and whether the visit is worth recording.
// Pure functions; the request middleware and the GEO tab both read the same catalogue.
import { ENGINES } from "./geo-crawlers";

const TOKENS = ENGINES.flatMap((e) => e.crawlers.map((c) => ({ ua: c.ua, needle: c.ua.toLowerCase(), engine: e.name })))
  // Longest first, so "Applebot-Extended" is not read as "Applebot".
  .sort((a, b) => b.needle.length - a.needle.length);

/** The catalogue name of the crawler in a User-Agent header, or null for everything else. */
export function matchCrawler(userAgent: string | null | undefined): string | null {
  if (!userAgent) return null;
  const ua = userAgent.toLowerCase();
  return TOKENS.find((t) => ua.includes(t.needle))?.ua ?? null;
}

export const engineOf = (crawler: string): string => TOKENS.find((t) => t.ua === crawler)?.engine ?? "Other";

/** Page and file reads only: API calls, server functions, build assets and local hosts are left out. */
export function visitPath(method: string, url: string): string | null {
  if (method !== "GET") return null;
  let u: URL;
  try { u = new URL(url); } catch { return null; }
  if (/^(localhost|127\.|\[::1\])/.test(u.host) || /^(id-preview--|preview--)|lovableproject\.com$/.test(u.hostname)) return null;
  const p = u.pathname;
  if (/^\/(api|_serverFn|_build|assets|\.well-known)(\/|$)/.test(p)) return null;
  if (/\.(js|css|map|png|jpe?g|gif|svg|webp|avif|ico|woff2?|ttf|json|mp4|webm|pdf)$/i.test(p)) return null;
  return p.slice(0, 300);
}

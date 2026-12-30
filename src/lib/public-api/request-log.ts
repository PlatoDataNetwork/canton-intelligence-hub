import { API_ROUTES } from "./boundary";
import { API_ERRORS } from "./errors";

const PREFIX = "/api/public";
export const UNKNOWN_ENDPOINT = "(unknown address)";

/** True for the V2 API requests the log counts. Browser preflights are not API use. */
export const isLoggedRequest = (method: string, pathname: string) => method !== "OPTIONS" && /^\/api\/public\/v2(?:\/|$)/.test(pathname);

/** The route pattern behind an address. Only patterns this site defines come back, so nothing the caller typed is ever stored. */
export function endpointPattern(pathname: string): string {
  const parts = pathname.replace(/\/+$/, "").split("/");
  let best: string[] | null = null;
  const holes = (p: string[]) => p.filter((s) => s.startsWith("$")).length;
  for (const { path } of API_ROUTES) {
    const p = path.replace(/\/+$/, "").split("/");
    if (p.length !== parts.length || !p.every((s, i) => s.startsWith("$") || s === parts[i])) continue;
    if (!best || holes(p) < holes(best)) best = p;
  }
  if (!best) return UNKNOWN_ENDPOINT;
  return best.map((s) => (s.startsWith("$") ? `{${s.slice(1)}}` : s)).join("/").slice(PREFIX.length) || "/";
}

/** An error code from the API's own vocabulary; anything else is stored as its status only. */
export const knownErrorCode = (body: unknown): string | null => {
  const code = (body as { error?: { code?: unknown } } | null)?.error?.code;
  return typeof code === "string" && Object.hasOwn(API_ERRORS, code) ? code : null;
};

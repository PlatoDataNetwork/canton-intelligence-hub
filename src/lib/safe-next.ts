/**
 * Where the sign-in page may send someone afterwards: a path on this site under /crm, or exactly /api-analytics.
 * Returns the path to use, or null for anything that could leave the CRM (full URLs, //host, backslashes,
 * encoded slashes or dots, `..`, control characters).
 */
export const CRM_HOME = "/crm";
/** The one other page that needs a sign-in. Matched whole: no sub-path, query or fragment. */
export const TELEMETRY_HOME = "/api-analytics";

export function safeNext(raw: unknown): string | null {
  if (typeof raw !== "string" || raw.length > 2000) return null;
  if (raw === TELEMETRY_HOME) return raw;
  // eslint-disable-next-line no-control-regex
  if (/[\\\u0000-\u0020\u007f-\u00a0\u2028\u2029]/.test(raw)) return null;
  const path = raw.split(/[?#]/, 1)[0] ?? "";
  if (!/^\/crm(?:\/|$)/.test(path) || path.includes("//")) return null;
  let decoded: string;
  try {
    decoded = decodeURIComponent(path);
  } catch {
    return null;
  }
  // A path that still holds a % after one decode was encoded twice.
  // eslint-disable-next-line no-control-regex
  if (/[\\%\u0000-\u001f\u007f]/.test(decoded)) return null;
  if (decoded.split("/").length !== path.split("/").length) return null;
  if (decoded.split("/").some((part) => part === "." || part === "..")) return null;
  const url = new URL(raw, "https://site.invalid");
  if (url.origin !== "https://site.invalid" || url.pathname !== path) return null;
  return raw;
}

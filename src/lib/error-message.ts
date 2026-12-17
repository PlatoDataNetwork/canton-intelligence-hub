/**
 * Turns any error a server or browser hands back into one plain sentence a page can show.
 * This file is shared: keep it byte-identical in every site's repo (src/lib/error-message.ts).
 *
 * The public API answers errors as { error: { code, message } }, older routes as { error: "…" },
 * and some as { message: "…" }. Putting the object form straight into JSX crashes the whole page
 * ("Objects are not valid as a React child"), so every error shown to a visitor goes through here.
 */
export function errorMessage(value: unknown, fallback: string): string {
  if (typeof value === "string") return value.trim() || fallback;
  if (value instanceof Error) return value.message.trim() || fallback;
  if (value && typeof value === "object") {
    const v = value as { error?: unknown; message?: unknown };
    if (v.error !== undefined && v.error !== null) return errorMessage(v.error, fallback);
    if (typeof v.message === "string" && v.message.trim()) return v.message.trim();
  }
  return fallback;
}

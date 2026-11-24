// Shared helpers for /api/public/v1: key hashing, JSON responses, ETags, typed errors.
export const CORS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "x-api-key, authorization, content-type, if-none-match",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Expose-Headers": "etag, x-ratelimit-remaining-minute, x-ratelimit-remaining-day",
};

export async function sha256(s: string): Promise<string> {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
}

export function newApiKey(): string {
  const b = crypto.getRandomValues(new Uint8Array(24));
  return "csk_" + btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function apiError(status: number, code: string, message: string, extra: Record<string, string> = {}) {
  return Response.json({ error: { code, message } }, { status, headers: { ...CORS, ...extra } });
}

export async function apiJson(request: Request, body: unknown, headers: Record<string, string> = {}) {
  const text = JSON.stringify(body);
  const etag = `W/"${(await sha256(text)).slice(0, 32)}"`;
  const h = { ...CORS, ...headers, ETag: etag, "Cache-Control": "private, max-age=60", "Content-Type": "application/json" };
  if (request.headers.get("if-none-match") === etag) return new Response(null, { status: 304, headers: h });
  return new Response(text, { status: 200, headers: h });
}

export const preflight = () => new Response(null, { status: 204, headers: CORS });

export function readKey(request: Request): string | null {
  const h = request.headers.get("x-api-key") ?? request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  return h && /^csk_[A-Za-z0-9_-]{20,64}$/.test(h.trim()) ? h.trim() : null;
}

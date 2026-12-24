import { API_ERRORS, type ApiErrorCode } from "./errors";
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

export function apiError(status: number, code: ApiErrorCode, message: string = API_ERRORS[code], extra: Record<string, string> = {}) {
  return Response.json({ error: { code, message } }, { status, headers: { ...CORS, ...extra } });
}

export async function apiJson(request: Request, body: unknown, headers: Record<string, string> = {}) {
  const text = JSON.stringify(body);
  const etag = `W/"${(await sha256(text)).slice(0, 32)}"`;
  const h = { ...CORS, "Cache-Control": "private, max-age=60", "Content-Type": "application/json; charset=utf-8", ...headers, ETag: etag };
  if (request.headers.get("if-none-match")?.split(",").some(value => value.trim() === etag || value.trim() === "*")) return new Response(null, { status: 304, headers: h });
  const complete = { ...h, "Content-Length": String(new TextEncoder().encode(text).byteLength) };
  if (request.headers.get("if-none-match") === etag) return new Response(null, { status: 304, headers: h });
  return new Response(text, { status: 200, headers: complete });
}

export const preflight = () => new Response(null, { status: 204, headers: CORS });

export function readKey(request: Request): string | null {
  const explicit = request.headers.get("x-api-key")?.trim();
  if (explicit) return explicit;
  const bearer = request.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1]?.trim();
  return bearer || null;
}

// External hosts (e.g. the Vercel mirror at canton.w3ai.io) have no privileged backend key,
// so key issuance and key checks are forwarded to the Lovable deployment that does.
// This must be the public address: the project-- address refuses the site's own data files.
export const HOME = "https://canton-signals.lovable.app";
export async function forwardIfExternal(request: Request): Promise<Response | null> {
  if (process.env["SUPABASE_SERVICE_ROLE_KEY"]) return null;
  const u = new URL(request.url);
  if (u.origin === HOME) return null;
  const h = new Headers();
  for (const k of ["content-type", "x-api-key", "authorization", "if-none-match"]) {
    const v = request.headers.get(k);
    if (v) h.set(k, v);
  }
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? request.headers.get("x-real-ip");
  if (ip) h.set("x-client-ip", ip);
  const res = await fetch(HOME + u.pathname + u.search, {
    method: request.method,
    headers: h,
    body: request.method === "GET" || request.method === "HEAD" ? null : await request.text(),
  });
  const out = new Headers(res.headers);
  out.delete("content-encoding");
  out.delete("content-length");
  if (res.status === 304 || res.status === 204) return new Response(null, { status: res.status, headers: out });
  const body = await res.arrayBuffer();
  out.set("Content-Length", String(body.byteLength));
  return new Response(body, { status: res.status, headers: out });
}

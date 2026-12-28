import { createStart, createCsrfMiddleware, createMiddleware } from "@tanstack/react-start";

import { apiBoundary, isApiHtmlPage } from "./lib/public-api/boundary";
import { apiError } from "./lib/public-api/core";

import { renderErrorPage } from "./lib/error-page";

const errorMiddleware = createMiddleware().server(async ({ next, request }) => {
  try {
    return await next();
  } catch (error) {
    if (new URL(request.url).pathname.startsWith("/api/") && !isApiHtmlPage(new URL(request.url).pathname)) return apiError(500, "server_error");
    if (error != null && typeof error === "object" && "statusCode" in error) {
      throw error;
    }
    console.error(error);
    return new Response(renderErrorPage(), {
      status: 500,
      headers: { "content-type": "text/html; charset=utf-8" },
    });
  }
});

const apiBoundaryMiddleware = createMiddleware().server(async ({ next, request }) => {
  const denied = apiBoundary(request);
  if (denied) return denied;
  const result = await next();
  if (new URL(request.url).pathname.startsWith("/api/") && !isApiHtmlPage(new URL(request.url).pathname) && result.response.headers.get("content-type")?.includes("text/html")) {
    return { ...result, response: apiError(500, "server_error") };
  }
  return result;
});

// Baseline security headers on the public hosts. Skipped on the editor preview, which is framed by Lovable.
const SECURITY_HEADERS: Record<string, string> = {
  "Content-Security-Policy": "upgrade-insecure-requests; frame-ancestors 'self'; base-uri 'self'; object-src 'none'",
  "X-Frame-Options": "SAMEORIGIN",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=()",
};
const securityHeadersMiddleware = createMiddleware().server(async ({ next, request }) => {
  const result = await next();
  const host = new URL(request.url).hostname;
  if (/^(id-preview--|preview--)|lovableproject\.com$|^localhost$|^127\./.test(host)) return result;
  const type = result.response.headers.get("content-type") ?? "";
  if (!type.includes("text/html")) return result;
  try {
    for (const [k, v] of Object.entries(SECURITY_HEADERS)) if (!result.response.headers.has(k)) result.response.headers.set(k, v);
    return result;
  } catch {
    const headers = new Headers(result.response.headers);
    for (const [k, v] of Object.entries(SECURITY_HEADERS)) if (!headers.has(k)) headers.set(k, v);
    return { ...result, response: new Response(result.response.body, { status: result.response.status, statusText: result.response.statusText, headers }) };
  }
});

// A refused server function (401, 403 or a failure) must never be kept by a shared cache; the framework drops headers set before an error.
const refusedCallMiddleware = createMiddleware().server(async ({ next, request }) => {
  const result = await next();
  const { response } = result;
  if (response.status < 400 || !new URL(request.url).pathname.startsWith("/_serverFn/") || response.headers.has("cache-control")) return result;
  const headers = new Headers(response.headers);
  headers.set("Cache-Control", "private, no-store");
  return { ...result, response: new Response(response.body, { status: response.status, statusText: response.statusText, headers }) };
});

// Records page reads by catalogued AI and search crawlers for the GEO tab. Everyone else passes straight through.
const crawlerVisitMiddleware = createMiddleware().server(async ({ next, request }) => {
  const result = await next();
  if (request.headers.get("user-agent")) {
    const { recordCrawlerVisit } = await import("./seo/crawler-log.server");
    await recordCrawlerVisit(request, result.response.status);
  }
  return result;
});

// Start installs this automatically when src/start.ts is absent; defining the
// file opts out, so re-add it explicitly to keep server functions protected
// from cross-site requests.
const csrfMiddleware = createCsrfMiddleware({
  filter: (ctx) => ctx.handlerType === "serverFn",
});

// requestMiddleware runs on every request; functionMiddleware only on server functions, where
// client sendContext is unvalidated input. Append to these arrays, never replace them.
// Enabling Lovable Cloud adds functionMiddleware: [attachSupabaseAuth], the bearer token that
// requireSupabaseAuth server functions need. Add it by hand only if Lovable Cloud or a
// user-managed Supabase project is connected, no middleware here sets Authorization, and the
// project did not intentionally replace it.
// Attach the signed-in user's token to server functions (needed by requireSupabaseAuth).
const attachAuth = createMiddleware({ type: "function" }).client(async ({ next }) => {
  if (typeof window === "undefined") return next();
  const { supabase } = await import("@/integrations/supabase/client");
  const { data } = await supabase.auth.getSession();
  const t = data.session?.access_token;
  return next(t ? { headers: { Authorization: `Bearer ${t}` } } : undefined);
});

export const startInstance = createStart(() => ({
  requestMiddleware: [errorMiddleware, apiBoundaryMiddleware, csrfMiddleware, refusedCallMiddleware, crawlerVisitMiddleware, securityHeadersMiddleware],
  functionMiddleware: [attachAuth],
}));

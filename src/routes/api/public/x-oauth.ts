import { createFileRoute } from "@tanstack/react-router";

/* Owner sign-in for @CantonSignals. Harmless to strangers: the callback only keeps tokens that
   belong to @CantonSignals, and no token is ever returned in a response. */
const page = (msg: string, status = 200) => new Response(`<!doctype html><meta name=robots content=noindex><body style="font-family:sans-serif;background:#0b0b0c;color:#eee;padding:40px"><h1>Canton Signals · X</h1><p>${msg.replace(/</g, "&lt;")}</p>`, { status, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });

export const Route = createFileRoute("/api/public/x-oauth")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const redirect = `${url.origin}/api/public/x-oauth`;
        const m = await import("@/research/x-oauth2.server");
        try {
          const code = url.searchParams.get("code"); const state = url.searchParams.get("state");
          if (url.searchParams.get("error")) return page(`X sign-in was cancelled (${url.searchParams.get("error")}).`, 400);
          if (code && state) return page(`Connected as @${await m.finishAuthorize(code, state, redirect)}. Posting will start on the next scheduled run.`);
          if (url.searchParams.get("status") !== null) { const s = await m.xOAuthStatus(); return page(s.connected ? `Connected as @${s.username}.` : "Not connected yet."); }
          return Response.redirect(await m.startAuthorize(redirect), 302);
        } catch (e) { return page((e as Error).message, 400); }
      },
    },
  },
});

import { createFileRoute } from "@tanstack/react-router";

/* Owner sign-in for @CantonSignals (default) or @infinitisignals (?account=infinitisignals). Harmless to strangers: the callback only keeps tokens that
   belong to the requested account, and no token is ever returned in a response. */
const page = (msg: string, status = 200) => new Response(`Canton Signals · X

${msg}
`, { status, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } }); // API boundary forbids HTML

export const Route = createFileRoute("/api/public/x-oauth")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const redirect = `${url.origin}/api/public/x-oauth`;
        const m = await import("@/research/x-oauth2.server");
        // On the way back from X, the pending state value tells which account started the sign-in.
        const state0 = url.searchParams.get("state");
        const account = state0 ? await m.accountForState(state0) : m.pickAccount(url.searchParams.get("account"));
        try {
          const code = url.searchParams.get("code"); const state = url.searchParams.get("state");
          if (url.searchParams.get("error")) return page(`X sign-in was cancelled (${url.searchParams.get("error")}).`, 400);
          if (code && state) return page(`Connected as @${await m.finishAuthorize(code, state, redirect, account)}. Posting will start on the next scheduled run.`);
          if (url.searchParams.get("status") !== null) { const s = await m.xOAuthStatus(account); return page(s.connected ? `Connected as @${s.username}.` : "Not connected yet."); }
          return Response.redirect(await m.startAuthorize(redirect, account), 302);
        } catch (e) { return page((e as Error).message, 400); }
      },
    },
  },
});

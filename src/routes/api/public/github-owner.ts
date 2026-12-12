import { createFileRoute } from "@tanstack/react-router";
import { OWNER_LOGIN, FRESH_MS, fetchOwner, readSnapshot, writeSnapshot } from "@/research/github-sync.server";

// Live GitHub profile + every public repo for one account, via the linked GitHub
// connection (anonymous fallback). Reads through the daily-refreshed snapshot table
// so overlays and the developers directory stay under 24h old without rate limits.
export const Route = createFileRoute("/api/public/github-owner")({
  server: { handlers: { GET: async ({ request }) => {
    const login = new URL(request.url).searchParams.get("login") ?? "";
    if (!OWNER_LOGIN.test(login)) return Response.json({ error: "Invalid account" }, { status: 400 });
    // Only accounts the site already tracks; never fetch arbitrary GitHub profiles for anonymous callers.
    const { readGithubAccounts } = await import("@/research/github-inventory.server");
    const lc = login.toLowerCase();
    if (!(await readGithubAccounts()).some((o) => o.login.toLowerCase() === lc)) {
      // The site's own asset pages ask with soft=1: an untracked account is an expected answer there, not an error.
      if (new URL(request.url).searchParams.get("soft") === "1") return new Response(null, { status: 204, headers: { "cache-control": "public, max-age=3600" } });
      return Response.json({ error: "Account not tracked" }, { status: 404 });
    }
    try {
      const cached = await readSnapshot(login);
      if (cached && Date.now() - Date.parse(cached.fetchedAt) < FRESH_MS) {
        return Response.json(cached.payload, { headers: { "cache-control": "public, max-age=1800" } });
      }
      const payload = await fetchOwner(login);
      if (!payload) {
        if (cached) return Response.json(cached.payload, { headers: { "cache-control": "public, max-age=300" } });
        return Response.json({ error: "GitHub profile unavailable" }, { status: 502 });
      }
      await writeSnapshot(login, payload);
      return Response.json(payload, { headers: { "cache-control": "public, max-age=1800" } });
    } catch { return Response.json({ error: "GitHub unavailable" }, { status: 502 }); }
  } } },
});

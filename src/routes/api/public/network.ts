import { createFileRoute } from "@tanstack/react-router";

/* Public chain data behind /network, one part at a time. Shared caches answer most visits, so opening the page
   does not add a Lighthouse read per visitor. */
const SHARED: Record<string, number> = { core: 120, pulse: 25, economy: 300, governance: 600, transfers: 15, lookup: 120 };

export const Route = createFileRoute("/api/public/network")({
  server: { handlers: { GET: async ({ request }) => {
    const q = new URL(request.url).searchParams, part = q.get("part") ?? "";
    const seconds = SHARED[part];
    if (!seconds) return Response.json({ error: "Unknown part." }, { status: 400 });
    const cursor = q.get("cursor") ?? "", find = (q.get("q") ?? "").trim();
    if ((cursor && !/^\d{1,15}$/.test(cursor)) || (part === "lookup" && (find.length < 3 || find.length > 240 || !/^[\w:.\- ]+$/.test(find)))) return Response.json({ error: "Invalid request." }, { status: 400 });
    const src = await import("@/network/source.server");
    try {
      const body = part === "core" ? await src.readCore() : part === "pulse" ? await src.readPulse() : part === "economy" ? await src.readEconomy() : part === "governance" ? await src.readGovernance() : part === "transfers" ? await src.readTransfers(cursor || undefined) : await src.lookup(find);
      const stale = Object.values(body.asOf).some((a) => a.stale);
      return Response.json(body, { headers: { "Cache-Control": stale ? "public, max-age=5, s-maxage=15" : `public, max-age=${Math.min(30, seconds)}, s-maxage=${seconds}, stale-while-revalidate=${seconds * 2}` } });
    } catch (error) {
      console.error(`Network ${part} read failed`, error instanceof Error ? error.message : "unknown");
      return Response.json({ error: "Network data is not answering right now." }, { status: 503, headers: { "Cache-Control": "no-store", "Retry-After": "15" } });
    }
  } } },
});

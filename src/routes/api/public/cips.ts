import { createFileRoute } from "@tanstack/react-router";

/* Official Canton Improvement Proposals, from one fixed public file. Takes no input. */
export const Route = createFileRoute("/api/public/cips")({
  server: { handlers: { GET: async () => {
    const { readCips } = await import("@/apps/governance/cips.server");
    const list = await readCips();
    return Response.json(list, { headers: { "Cache-Control": list.stale ? "public, max-age=30, s-maxage=60" : "public, max-age=300, s-maxage=1800" } });
  } } },
});

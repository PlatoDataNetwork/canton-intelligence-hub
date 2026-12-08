import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/validator-network")({
  server: { handlers: { GET: async () => {
    const { readNetworkStatus } = await import("@/validators/network-status.server");
    return Response.json({ networks: await readNetworkStatus() }, { headers: { "Cache-Control": "public, max-age=60, s-maxage=300" } });
  } } },
});
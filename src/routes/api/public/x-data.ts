import { createFileRoute } from "@tanstack/react-router";

// Read-only cached X Data snapshot, so external hosts without backend admin credentials can show the page.
export const Route = createFileRoute("/api/public/x-data")({
  server: {
    handlers: {
      GET: async () => {
        const { readXData } = await import("@/xdata/x-data.server");
        const bundle = await readXData(false);
        return Response.json(bundle, { headers: { "Cache-Control": "public, max-age=300" } });
      },
    },
  },
});

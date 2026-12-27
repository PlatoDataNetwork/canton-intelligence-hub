import { createFileRoute } from "@tanstack/react-router";

/* Read-only proxy for the Canton Explorer: forwards a small allow-list of public Lighthouse chain endpoints with
   the server-held key, and caches answers so the dashboard's live feed stays under the plan's rate limit. A host
   without a working key reads the Lovable host instead (src/lib/explorer-live.ts). Public chain data only. */
export const Route = createFileRoute("/api/public/explorer")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { readExplorer } = await import("@/lib/explorer-live.server");
        return readExplorer(request, process.env["LIGHTHOUSE_API_KEY"]);
      },
    },
  },
});

import { createFileRoute } from "@tanstack/react-router";
import { createExplorerProxy } from '@/lib/explorer-proxy';
import snapshot from '../../../../public/canton/data/explorer-startup.json';

/* Read-only proxy for the Canton Explorer: forwards a small allow-list of public
   Lighthouse chain endpoints with the server-held key, and caches answers so the
   dashboard's live feed stays under the plan's rate limit. Public chain data only. */

const readExplorer = createExplorerProxy(snapshot);

export const Route = createFileRoute("/api/public/explorer")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        return readExplorer(request, process.env['LIGHTHOUSE_API_KEY']);
      },
    },
  },
});

import { createFileRoute } from "@tanstack/react-router";
import { createExplorerProxy } from '@/lib/explorer-proxy';
import snapshot from '../../../../public/canton/data/explorer-startup.json';
import fundSnapshot from '../../../../public/canton/data/devfund-startup.json';
import rewardSnapshot from '../../../../public/canton/data/sv-rewards-startup.json';

/* Read-only proxy for the Canton Explorer: forwards a small allow-list of public
   Lighthouse chain endpoints with the server-held key, and caches answers so the
   dashboard's live feed stays under the plan's rate limit. Public chain data only. */

const readExplorer = createExplorerProxy(snapshot);
const readFund = createExplorerProxy(fundSnapshot);
const readRewards = createExplorerProxy(rewardSnapshot);

export const Route = createFileRoute("/api/public/explorer")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const path = new URL(request.url).searchParams.get('p') ?? '';
        const reader = path === 'svs/rewards' ? readRewards : path === 'svs' || path.startsWith('dev-fund') ? readFund : readExplorer;
        return reader(request, process.env['LIGHTHOUSE_API_KEY']);
      },
    },
  },
});

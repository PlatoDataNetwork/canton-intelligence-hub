# Network (/network)
- One page, one state: the address query is the only store of view, filters and open record (`parseState`/`toSearch` in `model.ts`). Page, shared links, Back and the Agent all use it, so never keep a filter in component state.
- `model.ts` is pure and shared by the page and the Agent's tools (`agent-tools.server.ts`), so both always report the same number. Add a figure there, not in a component.
- `source.server.ts` reads Lighthouse through the shared live reader, one read at a time, which falls back to the Lovable host, then to the last good copy marked stale. It drops validator contact e-mails; keep it that way.
- Say what a figure is: transfers and ledger functions are samples of the newest records, a licence date is when the record was written (over 200 were re-dated on 2025-07-06), and check-in rounds stop at 93,925 (May 2026). Never fill a gap with an estimate.
- On this page the Agent has the network tools and no paid web search (`endpoint.server.ts`).
- `/network?focus=<company id>` links from other pages open the Ecosystem view.
- The Explorer tab (`?view=explorer`, `ExplorerTab.tsx`) renders the Explorer page's own module, `window.CantonExplorer` from `public/canton/explorer.js`, in its embedded mode, loaded on demand. Change the Explorer there, never as a second copy here; `network.css` only restyles it to the Network look. Its revision is `src/lib/explorer-script.ts`.
- Chain reads for `/api/public/explorer` and `source.server.ts` go through `src/lib/explorer-live.server.ts`: allow-list first, this host's key, then the Lovable host, then the snapshot. A forwarded request is never forwarded again.
- Headline tiles and the Explorer follow their container width (the Agent panel narrows the page), never the window width.

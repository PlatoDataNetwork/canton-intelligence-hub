# Network (/network)
- One page, one state: the address query is the only store of view, filters and open record (`parseState`/`toSearch` in `model.ts`). Page, shared links, Back and the Agent all use it, so never keep a filter in component state.
- `model.ts` is pure and shared by the page and the Agent's tools (`agent-tools.server.ts`), so both always report the same number. Add a figure there, not in a component.
- `source.server.ts` reads Lighthouse through the shared explorer proxy, one read at a time, and falls back to the Lovable host, then to the last good copy marked stale. It drops validator contact e-mails; keep it that way.
- Say what a figure is: transfers and ledger functions are samples of the newest records, a licence date is when the record was written (over 200 were re-dated on 2025-07-06), and check-in rounds stop at 93,925 (May 2026). Never fill a gap with an estimate.
- On this page the Agent has the network tools and no paid web search (`endpoint.server.ts`).
- `/network?focus=<company id>` links from other pages open the Ecosystem view.

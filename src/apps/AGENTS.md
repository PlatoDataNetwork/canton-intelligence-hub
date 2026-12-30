# Terminal apps (Agent SDK, Learn DeFi, Alerts, Oracle, Governance, Live Status, API Telemetry)

- Each folder is one page; `apps.css` (`ap-` classes, `.ci-dash` tokens only) is shared so light and dark come free.
- Figures come from the existing cached routes. A missing or zero count shows "Not reported", and an old reading shows its own time: an outage must never look live.
- Agent SDK code and tool schemas are generated from `openapi.ts` (`agent-sdk/sdk.ts`), so they can't name an endpoint that isn't there.
- Alerts run only in the visitor's open page: no account, email or table. "Can't check" is its own result, never "not triggered".
- Oracle makes no paid AI or web search. Signals and Governance stories come from `/api/public/signal-search`, which reads only stories with a published article.
- `/api/telemetry` checks the caller's session on the server with `is_crm_member()`. The request log (`lib/public-api/request-log*`) stores route patterns, never paths, queries, keys or addresses, and prunes itself on write.

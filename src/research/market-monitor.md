# Canton market monitoring

## Delivery and access

Alerts are stored privately in `market_monitor_alerts` and emitted as structured
`canton_market_alert` warnings in server logs. No email or Slack delivery is configured.
The private reader is `GET /api/public/market-monitor?hours=1` (also accepts 6 or 24),
authenticated with the existing scheduled-job bearer credential. It returns bounded
minute aggregates, current alert state and rule settings with `private, no-store`.
It is deliberately absent from the public v1 API and MCP documentation.

Only trusted server code can write metrics. The writer RPC and both tables deny
anonymous and ordinary signed-in access. The handler verifies its credential before
loading the privileged client. Request identifiers, query strings, asset input,
IP addresses, API keys and provider error bodies are never recorded.

## Metrics

| Metric | Measurement |
|---|---|
| `index_refresh_attempt` | Actual index rebuilds, duration in milliseconds; fresh cache hits excluded |
| `index_refresh_success` | Rebuilds with successful current quotes and archive processing |
| `index_refresh_failure` | Failed rebuilds or live quote failures, including usable last-live/archive fallbacks |
| `index_fallback_served` | Observed fallback responses, including hot cached fallbacks; value is quote age in milliseconds |
| `index_stale_fallback` | Fallback observations at least five minutes old, or unknown/invalid timestamp |
| `index_response_failure` | Endpoint responses that ultimately return 502; distinct from recovered failures |
| `market_asset_rejected` | Asset validation rejections, grouped as invalid identifier, not allowed, or unsupported kind |

Reasons use fixed enums. Unsupported day/range requests are not asset rejections.
The last-live fallback still sets the existing public `liveError` flag exactly as
before; its real provider failure and retained quote timestamp are tracked separately.
Metric counts, sum and maximum value are stored in minute buckets. Average duration
or age is `value_sum / count`; counts are server observations, not unique visitors.

## Alert rules

| Condition | Warning | Critical |
|---|---|---|
| Refresh failures | 3 | 10 |
| Rejected assets | 20 | 100 |
| Stale fallback age | 5 minutes, or unknown age | 1 hour |

Failure/rejection thresholds use the current and four preceding UTC minute buckets
(a five-bucket window, not a precise sliding five-minute interval). Notifications
repeat at most once per 15 minutes per rule; reopening and warning-to-critical
escalation notify immediately. A fresh successful quote observation resolves a stale
alert. Failure/rejection alerts resolve on a subsequent metric write after their
window falls below threshold. Current state shows the latest observed condition;
without traffic, this is not a continuous synthetic price probe.

Atomic database updates and per-rule transaction locks coordinate visitors and Worker
isolates. Aggregates retain 30 days; each write removes at most 1,000 expired rows.
Alert rows retain latest state and notification counts, not every notification body.

## Runtime and failures

Each event is logged immediately as `canton_market_metrics`. Database writes have a
two-second deadline and run through the existing request-owned `runInBackground`
helper: Worker `waitUntil` extends the originating request, while local/other runtimes
await completion. No pending promise is shared between requests. Writes are never
retried (a timed-out transaction may already have committed), so metrics remain
best-effort during database outages. `canton_market_monitor_write_failed` reports a
miss without logging the storage exception or failing the public market response.
There is no extra polling schedule or recurring AI/provider request.

## Verification

Run the focused Vitest files and the cache/market-data regressions. PostgreSQL rules
are exercised by `market-monitor.integration.sql` in a privileged database test
session (the backend query tool can run the file verbatim). Ordinary sandbox
credentials correctly cannot modify these private tables. Its transaction restores
all metric/alert records at the end, including on assertion failure when the session
closes. Live rejection probes exercise actual validation,
durable counters, concurrent increments and warning deduplication without changing
any asset prices, custody data or historical market observations.
# Roadmap — Canton Open Intelligence brief (Ask Analyst upload)

Build the uploaded platform brief on the existing TanStack + Lovable Cloud stack.

- [x] Fix slow /app/index pricing: share requests, bound live-provider waits, show dated stored quotes, and verify the pricing screen.
- [x] Sweep remaining CIP pricing surfaces: classic Index/Explorer/Overview, CIPX variant, modeled portfolio, comparison history, deck and Analyst; preserve stored observations and fixed portfolio entries. Browser-verified index variants, Explorer and portfolio; code-reviewed Overview, deck, Analyst, company Market, daily capture, history script and storage definitions.

- [x] Data layer migration: projects, companies, repositories, signals, sources, research, whitepapers, calendar_events, agents, agent_runs, agent_memory, conversations, messages, message_sources, tags + junction tables (grants + RLS)
- [x] Backfill: 765 projects from the registry, 1,371 signals + 449 sources from the feed, signals linked to projects, Canton Analyst registered in agents
- [x] API routes: /api/public/health, /api/public/signals (paginated, filters), /api/public/projects (list + ?slug detail with repos/signals/whitepapers), /api/public/agents, /api/public/chat (conversation_id, last-20 history, SSE stream, persists messages + sources)
- [x] /ask page: full-height chat on the new chat API with conversation persistence
- [x] Citation chips + source side panel in AgentChat (knowledge results now emit citations too)
- [x] /signals page: chronological feed with type/date filters + expandable detail
- [x] /projects page: searchable grid + /projects/$slug detail
- [x] Verify build + Playwright checks (ask, signals, projects, detail, chat chips/panel, mobile)
- Research page with PDF preview: covered by the existing /research page; whitepapers table awaits a sync job (not built)
- Homepage dashboard stats band: skipped — the existing homepage already carries ecosystem stats; not duplicated
- Repositories table: empty until a GitHub sync job is built (github.json import) — future work
- [x] Sidebar: move the whole Analytics block (Signals, Divergence, GitHub, Developers) above the Signals & Events block (Adoption, Intelligence, Calendar, Community) in both the native and legacy menus

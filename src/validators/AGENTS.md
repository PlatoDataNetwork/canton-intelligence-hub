# Validator network analytics
- Keep standard validator activity on Lighthouse MainNet and Super Validator deployment observations on official allow-listed Foundation feeds; never mix test networks into production totals.
- Cache resolved per-network observations for five minutes and preserve dated startup/last-success values on failures; version alignment is not proof of uptime or consensus health.
- Keep network parsing and version calculations in browser-safe pure helpers shared by the page and tests; source addresses are fixed server-side to prevent arbitrary proxy requests.
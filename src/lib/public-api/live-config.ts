// Per-site values for the shared live-snapshot.server.ts. This file differs between sites; that one doesn't.
/** True only when /api/public/registry-sync checks a real official directory for this network. */
export const HAS_OFFICIAL_DIRECTORY = true;
/** Projects whose GitHub figures cover named repositories only, never the whole account. */
export const REPO_LIMITS: Record<string, string[]> = { "canton-signals": ["PlatoDataNetwork/canton-intelligence-hub"] };

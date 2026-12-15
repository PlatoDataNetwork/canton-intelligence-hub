/**
 * PER-SITE FILE: what the shared Registry card (src/registry-card/RegistryCard.tsx) needs to know
 * about this site. Each site keeps its own copy.
 */
import { PRICED_ASSETS } from "@/research/cip-basket";

/** Name shown under a project that has no sector. */
export const ECOSYSTEM_LABEL = "Canton Ecosystem";

/** The project's own page on this site. */
export const projectHref = (id: string) => `/registry/${encodeURIComponent(id)}`;

/** The project's token with a live price page, if it has one. */
export function tokenOf(id: string): { symbol: string; href: string } | undefined {
  const a = PRICED_ASSETS.find((x) => x.pid && x.pid === id);
  return a ? { symbol: a.symbol, href: `/asset/${a.id}` } : undefined;
}

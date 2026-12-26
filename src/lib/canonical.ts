/**
 * Whether any matched route already publishes a canonical link from its head().
 * The root shell prints its default canonical only when this is false, so a page can never
 * carry two: there is no list of "pages with their own canonical" to keep in step.
 */
type WithLinks = { links?: ReadonlyArray<{ rel?: unknown } | undefined> | undefined };

export function suppliesCanonical(matches: readonly WithLinks[]): boolean {
  return matches.some((match) => (match.links ?? []).some((link) => typeof link?.rel === "string" && link.rel.trim().toLowerCase() === "canonical"));
}

/** The default canonical address of a path on `site` (no trailing slash except the home page). */
export function defaultCanonical(site: string, pathname: string): string {
  const clean = pathname.replace(/\/+$/, "") || "/";
  return site + clean;
}

/** Evidence Atlas is kept as a backup design; /app and /overview use the original renderer. */
export function isAtlasOverview(pathname: string): boolean {
  return ['/overview-digital', '/overview-preview'].includes(pathname.replace(/\/$/, ''));
}

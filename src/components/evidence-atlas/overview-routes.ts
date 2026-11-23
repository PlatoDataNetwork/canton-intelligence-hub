/** Evidence Atlas is kept as a backup design; /app and /app/overview use the original renderer. */
export function isAtlasOverview(pathname: string): boolean {
  return ['/app/overview-digital', '/app/overview-preview'].includes(pathname.replace(/\/$/, ''));
}

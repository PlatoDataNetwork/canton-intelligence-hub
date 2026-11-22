/** The approved Overview shares its live-data renderer with the retained preview. */
export function isAtlasOverview(pathname: string): boolean {
  return ['/app', '/app/overview', '/app/overview-preview'].includes(pathname.replace(/\/$/, ''));
}
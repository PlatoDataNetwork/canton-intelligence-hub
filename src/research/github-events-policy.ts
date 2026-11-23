/** GitHub exposes at most three 100-event pages; stop earlier once the prior head is seen. */
export function githubPageComplete(ids: string[], page: number, previousHead?: string) {
  return ids.length < 100 || page >= 3 || (!!previousHead && ids.includes(previousHead));
}
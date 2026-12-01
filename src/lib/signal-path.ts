/** Canonical dashboard URL for legacy feed paths; public /feed URLs are unchanged. */
export function signalPath(path: string): string {
  return path.replace(/^(?:feed|signal)(?=[/?]|$)/, "signals");
}

import { useSyncExternalStore } from "react";

/**
 * Joins the site's docked Agent to the open /network page. While the page is mounted, each question carries the
 * page's address state, and the Agent's "view" events are handed back to the page to apply.
 */
export type NetworkBridge = {
  /** The page's current filters and selection, as its address query. */
  search: () => string;
  /** What the visitor is looking at, in words, for the panel header. */
  label: string;
  starters: string[];
  /** Moves the page to a new address query. */
  apply: (search: string) => void;
};
let current: NetworkBridge | null = null;
const listeners = new Set<() => void>();
export function setNetworkBridge(next: NetworkBridge | null) { current = next; listeners.forEach((f) => f()); }
export const networkBridge = () => current;
export function useNetworkBridge(): NetworkBridge | null {
  return useSyncExternalStore((f) => { listeners.add(f); return () => { listeners.delete(f); }; }, networkBridge, () => null);
}
/** Opens the docked Agent with a question already asked. */
export function askAgent(question: string) { window.postMessage({ type: "ci:ask", question }, window.location.origin); }

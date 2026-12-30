export type Lookup = { kind: "party" | "update"; id: string } | { kind: "round"; id: string; round: number };
export const LOOKUP_HELP = "Enter a full party ID (name::1220…), an update ID (1220 and 64 more characters) or a round number.";
const HASH = /^1220[0-9a-f]{64}$/;

/** Says what was typed, or null when it is none of the three records that can be looked up here. */
export function recognise(input: string): Lookup | null {
  const s = input.trim();
  if (HASH.test(s.toLowerCase())) return { kind: "update", id: s.toLowerCase() };
  const cut = s.lastIndexOf("::");
  if (cut > 0) {
    const name = s.slice(0, cut), print = s.slice(cut + 2).toLowerCase();
    return HASH.test(print) && /^[\w:.\- ]{1,170}$/.test(name) ? { kind: "party", id: `${name}::${print}` } : null;
  }
  const m = /^(?:round\s*)?#?\s*(\d{1,3}(?:,\d{3})+|\d{1,9})$/i.exec(s);
  if (!m) return null;
  const round = Number(m[1]!.replace(/,/g, ""));
  return { kind: "round", id: String(round), round };
}

export type NetState = "live" | "delayed" | "unavailable";
/** Live needs a fresh answer from the source and a ledger that moved recently. */
export const FRESH_MS = 3 * 60_000;
export function networkState(r: { update: number; observed: number; stale: boolean } | null, failed: boolean, now: number): NetState {
  if (!r) return "unavailable";
  if (r.stale || failed || now - r.observed > FRESH_MS || now - r.update > FRESH_MS) return "delayed";
  return "live";
}

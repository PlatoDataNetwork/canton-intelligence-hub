const CRYPTO_DESK = "crypto";
type Row = { title: string | null; source_type: string; published_at: string | null; meta?: unknown };

/**
 * A story about how the Canton Network is governed, judged by its headline: a numbered CIP, the super validators,
 * or a vote, committee or governance change on Canton itself. General crypto and company votes don't count.
 */
export function isGovernanceStory(row: Row): boolean {
  const t = row.title ?? "";
  if (row.source_type === "github" || !row.published_at || (row.meta as { desk?: string } | null)?.desk === CRYPTO_DESK) return false;
  if (/\bCIP-?\s?\d{4}\b/i.test(t) || /\bCanton Improvement Proposal/i.test(t)) return true;
  if (/\bsuper[- ]validators?\b/i.test(t)) return true;
  return /\b(canton|global synchronizer|splice)\b/i.test(t) && /\b(governance|votes?|voting|voted|committee|proposals?|proposes?)\b/i.test(t);
}
/** Headline words that bring in every candidate for the test above. */
export const GOVERNANCE_WORDS = ["CIP", "super validator", "super-validator", "vote", "voting", "governance", "committee", "propos"];

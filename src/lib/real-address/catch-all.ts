/** What the server still has to look up before it can tell a real dashboard address from a made-up one. */
export type AddressPlan = { kind: "ok" } | { kind: "missing" } | { kind: "research"; id: string };

const OK: AddressPlan = { kind: "ok" };
const MISSING: AddressPlan = { kind: "missing" };

/** Papers the Whitepapers page opens as their own address (WHITEPAPERS in public/canton/app.js; checked by a test). */
export const WHITEPAPER_SLUGS = ["canton-index-protocol", "canton-network-ecosystem-deep-dive", "canton-issued-carbon-credits"];
/** Papers with a slide deck at /whitepapers/<slug>/deck (DECKS in public/canton/deck.js; checked by a test). */
export const DECK_SLUGS = ["canton-network-ecosystem-deep-dive", "canton-index-protocol", "canton-issued-carbon-credits"];

/**
 * Sub-addresses the dashboard catch-all really opens, mirroring route() in public/canton/app.js:
 * /registry/<id>, /research/<id>, /whitepapers/<slug>[/deck[/<n>]] and /repo/<owner>/<name>.
 * Every other address with extra segments, and every /sip-... address, renders no page of its own.
 */
export function catchAllPlan(splat: string): AddressPlan {
  const [page = "", ...rest] = splat.split("/").filter(Boolean);
  if (page.startsWith("sip-")) return MISSING;
  // The static dashboard forwards every /whitepaper... address to the deep dive.
  if (page === "whitepaper") return OK;
  // A repository name is always owner/name. Which names exist is only in the 10 MB GitHub snapshot the
  // browser loads, so a well-formed name is never judged here.
  if (page === "repo") return rest.length === 2 ? OK : MISSING;
  if (!rest.length) return OK;
  const [first = "", second, third] = rest;
  if (page === "registry") return rest.length === 1 ? OK : MISSING;
  if (page === "research") return rest.length === 1 ? { kind: "research", id: first } : MISSING;
  if (page === "whitepapers") {
    if (rest.length === 1) return WHITEPAPER_SLUGS.includes(first) ? OK : MISSING;
    const deck = second === "deck" && (rest.length === 2 || (rest.length === 3 && /^\d{1,3}$/.test(third ?? "")));
    return deck && DECK_SLUGS.includes(first) ? OK : MISSING;
  }
  return MISSING;
}

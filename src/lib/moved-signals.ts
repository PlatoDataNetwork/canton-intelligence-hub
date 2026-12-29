/** Story addresses posted on X whose article was never written, and where they lead instead: a related story, or
    the Signals page when there is none. Used only while the address has no page of its own, so the redirect is temporary. */
export const MOVED_SIGNALS: ReadonlyMap<string, { slug?: string }> = new Map([
  ["stellar-xlm-just-beat-xrp-ledger-by-1-6-billion-in-2026-tokenized-fund-growth", { slug: "stellar-tokenized-funds-rise-100-6-million-outpacing-ethereum-and-xrp-combined" }],
  ["lido-begins-launchnodes-validator-exits-after-breach", {}],
]);

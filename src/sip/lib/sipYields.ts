// @ts-nocheck — imported CIP code, kept close to the source project.
/**
 * Published effective annualized dividend yields for the CIP preferreds.
 * Display-only metadata (yield badges, security analytics tooltips). NOT
 * layered into the canonical CIPX Index value — the index is purely price-
 * based. Kept out of `sipIndex.ts` so the live pricing engine has no
 * accidental coupling to coupon data.
 */
export const SIP_ANNUAL_YIELDS: Record<string, number> = {
  MSTR: 0,
  BTC: 0,
  STRC: 0.1159,
  STRD: 0.1325,
  STRK: 0.1069,
  STRF: 0.0998,
};

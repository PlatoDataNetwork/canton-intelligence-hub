// Genesis Lifetime Access: one-time $29.95 supporter pass, capped at 1,000 passes.
export const GENESIS_PRICE_ID = "genesis_lifetime_once";
export const GENESIS_PRODUCT_ID = "genesis_lifetime";
export const GENESIS_PRICE_LABEL = "$29.95";
export const GENESIS_LIMIT = 1000;

export function genesisRemaining(sold: number): number {
  return Math.max(0, GENESIS_LIMIT - Math.max(0, Math.floor(sold)));
}

export function genesisSoldOut(sold: number): boolean {
  return genesisRemaining(sold) === 0;
}

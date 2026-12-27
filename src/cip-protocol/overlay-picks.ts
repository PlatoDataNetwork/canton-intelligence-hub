/**
 * Which constituent lines to draw over the index, and why.
 *
 * The overlay used to seed itself with `sort(() => Math.random() - 0.5).slice(0, 6)`: six constituents
 * picked at random on every load. Two people comparing the same chart saw different lines, nobody could
 * say what the six had in common, and a reload silently changed the picture. Every preset here answers a
 * question instead, and every one is deterministic — same data, same lines, for everyone.
 */
export type OverlayAsset = { symbol: string; chg?: number | null | undefined; weight?: number | null | undefined };

export const OVERLAY_PRESETS = ["movers", "gainers", "losers", "leaders", "all"] as const;
export type OverlayPreset = (typeof OVERLAY_PRESETS)[number];

/** Label, and the question the preset answers. The hint is shown under the rail. */
export const PRESET_COPY: Record<OverlayPreset, [string, string]> = {
  movers: ["Movers", "The constituents that travelled furthest since inception, up or down — the lines that explain the level."],
  gainers: ["Gainers", "Only constituents above their inception price."],
  losers: ["Losers", "Only constituents below their inception price."],
  leaders: ["Heaviest", "The largest live weights — the holdings the index leans on most."],
  all: ["All", "Every held constituent. Crowded on purpose: it shows how wide the spread is."],
};

export const OVERLAY_LIMIT = 5;

const finite = (v?: number | null): v is number => typeof v === "number" && Number.isFinite(v);

/**
 * The symbols to overlay, in drawing order. Ties break on symbol so the result never depends on the
 * order the feed happened to return. `all` ignores the limit; it is the one preset that means "everything".
 */
export function overlayPicks(assets: OverlayAsset[], preset: OverlayPreset, limit: number = OVERLAY_LIMIT): string[] {
  const by = (pick: (a: OverlayAsset) => number, keep: (a: OverlayAsset) => boolean) =>
    assets.filter(keep).sort((a, b) => pick(b) - pick(a) || a.symbol.localeCompare(b.symbol)).slice(0, limit).map((a) => a.symbol);
  switch (preset) {
    case "all": return [...assets].sort((a, b) => a.symbol.localeCompare(b.symbol)).map((a) => a.symbol);
    case "gainers": return by((a) => a.chg as number, (a) => finite(a.chg) && a.chg > 0);
    case "losers": return by((a) => -(a.chg as number), (a) => finite(a.chg) && a.chg < 0);
    case "leaders": return by((a) => a.weight as number, (a) => finite(a.weight) && a.weight > 0);
    case "movers": default: return by((a) => Math.abs(a.chg as number), (a) => finite(a.chg));
  }
}

/** True when the picks are exactly what the preset would choose, so the rail can show which one is live. */
export function matchesPreset(picked: string[], assets: OverlayAsset[], preset: OverlayPreset, limit: number = OVERLAY_LIMIT): boolean {
  const want = overlayPicks(assets, preset, limit);
  return want.length === picked.length && want.every((s) => picked.includes(s));
}

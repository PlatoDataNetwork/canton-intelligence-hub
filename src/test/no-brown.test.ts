/**
 * Site rule: no brown anywhere. Brown is a dark or desaturated orange / red, and on this black
 * canvas any translucent amber or red fill turns brown too. This scans every style and component
 * source, the example companies (their configs hold the brand accent) and the SVGs in public/, and fails on anything that would render brown, including a warm
 * palette variable (or a per-item `--c` that can be warm) mixed toward transparent.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = path.resolve(__dirname, "../..");
const SELF = path.basename(__filename);

function files(dir: string, exts: RegExp): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = path.join(dir, f);
    if (statSync(p).isDirectory()) return files(p, exts);
    return exts.test(f) && f !== SELF && f !== "routeTree.gen.ts" ? [p] : [];
  });
}

const stripComments = (s: string) =>
  s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'])\/\/.*$/gm, "$1");

/** Hue (degrees), saturation and lightness (0–1) of an RGB colour. */
function hsl(r: number, g: number, b: number) {
  const [R, G, B] = [r / 255, g / 255, b / 255];
  const max = Math.max(R, G, B);
  const min = Math.min(R, G, B);
  const l = (max + min) / 2;
  const d = max - min;
  if (d === 0) return { h: 0, s: 0, l };
  const s = d / (1 - Math.abs(2 * l - 1));
  let h = max === R ? ((G - B) / d) % 6 : max === G ? (B - R) / d + 2 : (R - G) / d + 4;
  h *= 60;
  return { h: h < 0 ? h + 360 : h, s, l };
}

const warm = (h: number) => h >= 8 && h <= 50; // orange through amber (pure reds are allowed solid)

/**
 * The forbidden colours, by name AND by their own hex. Until 1.6.0 these two disagreed: the regex
 * rejected `color: tan` while the hex check passed `color: #D2B48C`, which is the same colour. A rule
 * that forbids a colour by name and allows it by number is worse than one that misses it twice,
 * because it reads as covered. The hex of every name below is now flagged on sight.
 */
const NAMED_HEX: Record<string, string> = {
  brown: "#a52a2a",
  saddlebrown: "#8b4513",
  sienna: "#a0522d",
  chocolate: "#d2691e",
  peru: "#cd853f",
  burlywood: "#deb887",
  rosybrown: "#bc8f8f",
  sandybrown: "#f4a460",
  maroon: "#800000",
  tan: "#d2b48c",
};
const NAMED = new RegExp(`\\b(${Object.keys(NAMED_HEX).join("|")})\\b`, "i");
const NAMED_HEXES = new Set(Object.values(NAMED_HEX));

/**
 * Brown is a warm hue that is dark, or muted, or both. Lightness alone was the rule until 1.6.0 and it
 * caught only the dark end: `sienna` (l 0.40) and `orange-700` were flagged, while `tan` (s 0.44,
 * l 0.69), `burlywood` (0.57 / 0.70), camel `#C19A6B` (0.41 / 0.59) and koolandthegang.com's own
 * `#AB9B6D` (0.27 / 0.55) all passed — every one of them a colour Amjad's rule names. Saturation is
 * the discriminator the palette actually needs: what must stay allowed is vivid, not pale. COPR's
 * accents sit at s 1.00 (#FF9A5C) and 0.95 (#F97316), far above the line.
 *
 * Amjad set the threshold at 0.65 (2026-10-19). Do not loosen it to make a colour pass: the colour is
 * the bug. A dashboard that was green before this and is red after it has a real brown in it.
 *
 * The muted clause stops short of near-whites, because a cream is not a brown. His rule forbids a
 * "dark or muted orange / red", and an ivory at lightness 0.92 is neither — it is an off-white that
 * happens to sit on a warm hue. Without this the Kool fan site's body colour #F7ECDD (h 35, s 0.62,
 * l 0.92) was flagged, which is a false positive, not a catch. Everything the rule exists for is well
 * below the line: tan 0.69, burlywood 0.70, camel 0.59, koolandthegang.com's #AB9B6D 0.55 (1.8.0).
 */
const MUTED_MAX_S = 0.65;
const MUTED_MAX_L = 0.8;
const brownish = (c: { h: number; s: number; l: number }) =>
  warm(c.h) && c.s > 0.12 && (c.l < 0.45 || (c.s < MUTED_MAX_S && c.l < MUTED_MAX_L));
// Warm or per-item colour variables of the COPR palette, mixed toward transparent, brown on the dark canvas.
const WARM_MIX =
  /color-mix\(\s*in\s+\w+\s*,\s*var\(--(?:warn|bad|cu|k-filing|k-watch|k-quiet|c)\)[^,]*,\s*transparent\s*\)/;
const TAILWIND =
  /\b(?:bg|text|border|from|via|to|fill|stroke|ring|outline|shadow|decoration)-(?:stone-\d+|(?:amber|orange|yellow)-(?:[7-9]\d\d)|red-9\d\d)\b/;

function problems(file: string): string[] {
  const src = stripComments(readFileSync(file, "utf8"));
  const out: string[] = [];
  const isStyle = /\.(css|svg)$/.test(file);
  for (const line of src.split("\n")) {
    if (isStyle || /(color|fill|stroke|background|style|className)/i.test(line)) {
      const n = NAMED.exec(line);
      if (n && /[:"'=]\s*[^;]*\b/.test(line)) out.push(`named colour "${n[1]}": ${line.trim()}`);
    }
    const mix = WARM_MIX.exec(line);
    if (mix) out.push(`translucent warm mix (brown on black): ${line.trim()}`);
    const tw = TAILWIND.exec(line);
    if (tw) out.push(`dark warm Tailwind class ${tw[0]}: ${line.trim()}`);
    for (const m of line.matchAll(/#([0-9a-f]{6})\b/gi)) {
      const hex = `#${m[1]!.toLowerCase()}`;
      const v = parseInt(m[1]!, 16);
      const c = hsl(v >> 16, (v >> 8) & 255, v & 255);
      if (NAMED_HEXES.has(hex)) out.push(`named brown as a hex ${hex}: ${line.trim()}`);
      else if (brownish(c))
        out.push(
          `brown hex #${m[1]} (h ${c.h.toFixed(0)}, s ${c.s.toFixed(2)}, l ${c.l.toFixed(2)}): ${line.trim()}`,
        );
    }
    for (const m of line.matchAll(
      /rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)(?:[\s,/]+([\d.]+))?\s*\)/gi,
    )) {
      const c = hsl(Number(m[1]), Number(m[2]), Number(m[3]));
      const a = m[4] === undefined ? 1 : Number(m[4]);
      const reddish = c.h < 8 || c.h > 345;
      if ((warm(c.h) || reddish) && c.s > 0.12 && a < 0.5)
        out.push(`translucent warm fill (brown on black): ${line.trim()}`);
      else if (brownish(c)) out.push(`brown rgb: ${line.trim()}`);
    }
  }
  return out;
}

describe("no brown anywhere on the site", () => {
  const all = [
    ...files(path.join(ROOT, "src"), /\.(css|tsx?)$/),
    ...files(path.join(ROOT, "examples"), /\.(css|tsx?|svg)$/),
    ...files(path.join(ROOT, "public"), /\.svg$/),
  ];

  it("scans the styles, components and public SVGs", () => {
    expect(all.length).toBeGreaterThan(20);
  });

  it.each(all.map((f) => [path.relative(ROOT, f), f]))("%s has no brown", (_rel, file) => {
    expect(problems(file)).toEqual([]);
  });

  it("would catch brown, including the light muted end the old rule missed", () => {
    // This exercises the real decision, not a copy of it: `brownish` and `NAMED_HEXES` are the same
    // two the scan above uses. The previous version of this test re-implemented the rule inline, so it
    // proved only that the copy agreed with itself.
    const verdict = (hex: string) => {
      const v = parseInt(hex.slice(1), 16);
      const c = hsl(v >> 16, (v >> 8) & 255, v & 255);
      return NAMED_HEXES.has(hex.toLowerCase()) || brownish(c);
    };

    // allow-brown: deliberate brown samples that prove this guard catches brown.
    // The dark end, which the lightness rule already caught.
    for (const hex of ["#8b4513", "#a0522d"]) expect([hex, verdict(hex)]).toEqual([hex, true]);
    // The light, muted end, which it did not: every one of these passed before 1.6.0.
    // tan 0.44/0.69 · burlywood 0.57/0.70 · camel 0.41/0.59 · koolandthegang.com 0.27/0.55
    for (const hex of ["#d2b48c", "#deb887", "#c19a6b", "#ab9b6d"])
      expect([hex, verdict(hex)]).toEqual([hex, true]);
    // Named browns that are neither dark nor muted, caught because the name's own hex is listed.
    for (const hex of ["#d2691e", "#f4a460"]) expect([hex, verdict(hex)]).toEqual([hex, true]);
    // A warm near-white is an off-white, not a brown: the muted clause stops at lightness 0.80.
    // #f7ecdd is the Kool fan site's body colour, s 0.62 — under the saturation line, over the
    // lightness one. It must pass, and the pale browns just below it must not.
    for (const hex of ["#f7ecdd", "#fffaf0", "#faf0e6"])
      expect([hex, verdict(hex)]).toEqual([hex, false]);

    // What must stay allowed: the template's own accents and the cool palette.
    // COPR dark 1.00 · COPR light 0.95 · a bright gold 0.89 · green · near-black
    for (const hex of ["#ff9a5c", "#f97316", "#f3a72e", "#3fd68b", "#0a0a0a"])
      expect([hex, verdict(hex)]).toEqual([hex, false]);
  });

  it("forbids each named colour by its name and by its own hex, identically", () => {
    // The contradiction 1.6.0 closed: `color: tan` was rejected and `color: #D2B48C` was not.
    for (const [name, hex] of Object.entries(NAMED_HEX)) {
      expect([name, NAMED.test(`color: ${name}`)]).toEqual([name, true]);
      expect([hex, NAMED_HEXES.has(hex)]).toEqual([hex, true]);
    }
  });
});

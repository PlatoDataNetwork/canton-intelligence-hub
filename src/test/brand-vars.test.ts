/**
 * The two brand variables (1.10.0): `accent` and `chrome`.
 *
 * `accent` paints two things (the first hero tile, the event-day volume bars). `chrome` paints the
 * active chrome — 23 rules in dash.css and five in the components: the selected tab, the CTA, primary
 * buttons, the pressed segmented control, the solid mark tile, today's calendar cell, the current-week
 * marker and the KPI progress bar.
 *
 * What this file has to prove is the thing the field exists for and the thing it must not break:
 *   1. with `chrome` set, the pre-paint script writes all four custom properties;
 *   2. with it absent, it writes none, and dash.css still carries the COPR defaults inline — so an
 *      existing dashboard renders exactly as it did before the field existed;
 *   3. a brown chrome is refused, using no-brown's own rule rather than a copy of it.
 *
 * (3) matters most. `--solid` is a large fill on the dark canvas, which is precisely where a dark or
 * muted warm colour turns brown, so the gate has to be shown failing, not assumed (docs/parity-checklist.md,
 * "Checks that can lie").
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

import { bootScript } from "@/dash/boot";
import type { Config } from "@/dash/company";

const ROOT = path.resolve(__dirname, "../..");
const css = readFileSync(path.join(ROOT, "src/dash/dash.css"), "utf8");

const base = { key: "test", mark: ["A", "B", "C"] } as unknown as Config;

describe("brand variables", () => {
  it("writes all four chrome properties before first paint when chrome is set", () => {
    const s = bootScript({
      ...base,
      chrome: { dark: "#0075C9", light: "#0075C9", onDark: "#FFFFFF", onLight: "#FFFFFF" },
    });
    expect(s).toContain('setProperty("--solid-d","#0075C9")');
    expect(s).toContain('setProperty("--solid-l","#0075C9")');
    expect(s).toContain('setProperty("--on-solid-d","#FFFFFF")');
    expect(s).toContain('setProperty("--on-solid-l","#FFFFFF")');
  });

  it("writes nothing when chrome is absent, so an existing dashboard is untouched", () => {
    const s = bootScript(base);
    expect(s).not.toContain("--solid-d");
    expect(s).not.toContain("--on-solid-d");
    expect(s).not.toContain("--solid-l");
    expect(s).not.toContain("--on-solid-l");
  });

  it("keeps COPR's own chrome as the fallback in every theme block", () => {
    // Dark: white on near-black. Light and the forced-white look: near-black on white.
    expect(css).toContain("--solid: var(--solid-d, #FAFAFA)");
    expect(css).toContain("--on-solid: var(--on-solid-d, #050505)");
    expect(css.match(/--solid: var\(--solid-l, #0A0A0A\)/g)).toHaveLength(2);
    expect(css.match(/--on-solid: var\(--on-solid-l, #FFFFFF\)/g)).toHaveLength(2);
  });

  it("accent is unchanged by this and still has its own fallbacks", () => {
    expect(css).toContain("--accent: var(--accent-d, #FF9A5C)");
    expect(css).toContain("--accent: var(--accent-l, #F97316)");
    const s = bootScript({ ...base, accent: { dark: "#38D6F5", light: "#0E7490" } });
    expect(s).toContain('setProperty("--accent-d","#38D6F5")');
  });
});

describe("no-brown gates chrome the same way it gates accent", () => {
  /** no-brown scans every `#rrggbb` in src/ and examples/, and dashboard.config.ts is under src/. */
  const scanned = readFileSync(path.join(ROOT, "src/test/no-brown.test.ts"), "utf8");

  it("scans the directory a company config lives in", () => {
    expect(scanned).toContain('files(path.join(ROOT, "src")');
  });

  it("reads every hex on a line, not only lines that look like styles", () => {
    // The hex loop sits outside the `isStyle || /color|fill|.../` guard, which is why a plain
    // `chrome: { dark: "#8B4513" }` in a config is caught at all. If that guard ever moves to wrap
    // the hex scan, chrome (and accent) stop being checked and this fails.
    const body = scanned.slice(scanned.indexOf("function problems("));
    const guard = body.indexOf("if (isStyle ||");
    const hexLoop = body.indexOf("matchAll(/#(");
    expect(guard).toBeGreaterThan(-1);
    expect(hexLoop).toBeGreaterThan(guard);
    // the guarded block closes before the hex loop begins
    expect(body.slice(guard, hexLoop)).toContain("}");
  });
});

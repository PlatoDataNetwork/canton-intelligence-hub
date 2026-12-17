/**
 * No brown on any Infiniti Signals site. This test is shared: keep it byte-identical in every site's repo.
 *
 * On dark backgrounds a translucent amber, orange or red fill turns brown, so warm colours may be used
 * only as solid text, lines and dots. This scans every stylesheet in src/ and public/ for:
 *  - a background, box-shadow or fill that mixes a warm status colour (--warn, --bad, --red, …) with
 *    something else (color-mix, or a percentage / transparency), and
 *  - a background, box-shadow or fill with a translucent warm rgba()/rgb(... / a) value.
 * Status colours live in src/styles/status-tones.css.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = process.cwd();
const SKIP_DIRS = new Set(["node_modules", "dist", ".output", ".vercel", ".git", "math"]);

function stylesheets(dir: string, out: string[] = []): string[] {
  let entries: string[] = [];
  try { entries = readdirSync(dir); } catch { return out; }
  for (const name of entries) {
    if (SKIP_DIRS.has(name)) continue;
    const path = join(dir, name);
    const info = statSync(path);
    if (info.isDirectory()) stylesheets(path, out);
    else if (name.endsWith(".css") && !name.endsWith(".min.css")) out.push(path);
  }
  return out;
}

const WARM_VAR = /--(warn|bad|red|orange|amber|down|neg|danger|err|error|gold|yellow|brown)[a-z0-9-]*/i;
const FILL = /(background(?:-color|-image)?|box-shadow|fill)\s*:[^;}]*/gi;

function translucentWarm(value: string): boolean {
  for (const m of value.matchAll(/rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)(?:[\s,/]+([\d.]+%?))?/g)) {
    const [r, g, b] = [Number(m[1]), Number(m[2]), Number(m[3])];
    const raw = m[4];
    if (raw === undefined) continue;
    const alpha = raw.endsWith("%") ? parseFloat(raw) / 100 : parseFloat(raw);
    if (alpha < 0.9 && r > 120 && r > b + 40 && g < r) return true;
  }
  // Brand colours given as channels: rgb(var(--brand-rgb, 255 45 46) / .2). Judge the fallback channels.
  for (const m of value.matchAll(/rgba?\(\s*var\(\s*--[\w-]+\s*,\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)\s*\)\s*[,/]\s*([\d.]+%?)/g)) {
    const [r, g, b] = [Number(m[1]), Number(m[2]), Number(m[3])];
    const raw = m[4]!;
    const alpha = raw.endsWith("%") ? parseFloat(raw) / 100 : parseFloat(raw);
    if (alpha < 0.9 && r > 120 && r > b + 40 && g < r) return true;
  }
  return false;
}

export function brownFills(css: string): string[] {
  const found: string[] = [];
  for (const m of css.matchAll(FILL)) {
    const value = m[0];
    const mixesWarm = WARM_VAR.test(value) && /color-mix|transparent|%|\/\s*0?\.\d/.test(value);
    if (mixesWarm || translucentWarm(value)) found.push(value.trim().slice(0, 160));
  }
  return found;
}

describe("no brown", () => {
  it("catches a tinted warm fill", () => {
    expect(brownFills(".x{background:color-mix(in oklab,var(--warn) 8%,var(--panel))}")).toHaveLength(1);
    expect(brownFills(".x{background:rgba(217,164,65,.12)}")).toHaveLength(1);
    expect(brownFills(".x{background:rgb(var(--bad-rgb) / .1)}")).toHaveLength(1);
    expect(brownFills(".x{background:rgb(var(--brand-y-rgb,255 45 46) / .2)}")).toHaveLength(1);
    expect(brownFills(".x{background:rgb(var(--brand-y-rgb,230 255 106) / .5)}")).toHaveLength(0);
    expect(brownFills(".x{color:var(--warn);border:1px solid var(--warn);background:var(--panel2)}")).toHaveLength(0);
  });

  it("no stylesheet tints a background with amber, orange or red", () => {
    const problems: string[] = [];
    for (const file of [...stylesheets(join(ROOT, "src")), ...stylesheets(join(ROOT, "public"))]) {
      for (const hit of brownFills(readFileSync(file, "utf8"))) problems.push(`${relative(ROOT, file)}: ${hit}`);
    }
    expect(problems).toEqual([]);
  });
});

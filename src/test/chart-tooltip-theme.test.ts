import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

/*
 * Rule: a chart tooltip's text must be readable against the tooltip's own
 * background. Recharts paints a tooltip row black (#000) whenever the series
 * behind it carries no colour of its own - which is the case for a Bar whose
 * fill comes from per-row <Cell> children - and contentStyle only colours the
 * container, so the row ends up black on a dark popover. Every tooltip that
 * uses recharts' default content therefore has to name its row/label colour.
 */

const SPREAD = '{...chartTooltipProps}';

function tsxFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) return tsxFiles(full);
    return name.endsWith('.tsx') ? [full] : [];
  });
}

/** End index (exclusive) of the JSX tag that starts at `start`. */
function tagEnd(src: string, start: number): number {
  let depth = 0;
  let quote: string | null = null;
  for (let j = start; j < src.length; j++) {
    const c = src[j];
    if (quote) {
      if (c === '\\') { j++; continue; }
      if (c === quote) quote = null;
    } else if (c === '"' || c === "'" || c === '`') quote = c;
    else if (c === '{') depth++;
    else if (c === '}') depth--;
    else if (c === '>' && depth === 0) return j + 1;
  }
  return -1;
}

function tooltipTags(src: string): string[] {
  const out: string[] = [];
  for (const m of src.matchAll(/<Tooltip\b/g)) {
    const end = tagEnd(src, m.index!);
    if (end > 0) out.push(src.slice(m.index!, end));
  }
  return out;
}

describe('chart tooltip theming', () => {
  it('colours tooltip label and row text with the popover foreground', () => {
    const theme = readFileSync('src/cip-protocol/chartTheme.ts', 'utf8');
    expect(theme).toContain('export const chartTooltipText = { color: "var(--popover-foreground)" }');
    expect(theme).toMatch(/itemStyle:\s*chartTooltipText/);
    expect(theme).toMatch(/labelStyle:\s*chartTooltipText/);
    // A hard-coded white would go unreadable the moment the tooltip turns light.
    expect(theme).not.toMatch(/color:\s*["']#(?:fff|FFF)/);
  });

  it('gives every recharts tooltip that uses the default content a row colour', () => {
    const files = tsxFiles('src').filter((f) => /from ["']recharts["']/.test(readFileSync(f, 'utf8')));
    expect(files.length).toBeGreaterThan(0);
    const offenders: string[] = [];
    for (const file of files) {
      for (const tag of tooltipTags(readFileSync(file, 'utf8'))) {
        // A custom `content` renderer draws its own markup and owns its colours.
        if (/\bcontent=\{/.test(tag)) continue;
        if (!/itemStyle/.test(tag) && !tag.includes(SPREAD)) offenders.push(`${file}: ${tag.slice(0, 70)}`);
      }
    }
    expect(offenders).toEqual([]);
  });

  it('matches the backtest tooltip text to the background its own stylesheet forces', () => {
    // backtest.css forces the tooltip background to --panel, so the text has to
    // come from that pair: on that page --popover is white while --panel is dark.
    const css = readFileSync('src/components/dashboard/backtest.css', 'utf8');
    expect(css).toMatch(/\.bt-chart \.recharts-default-tooltip\{[^}]*background:var\(--panel\)/);
    const page = readFileSync('src/components/dashboard/BacktestPage.tsx', 'utf8');
    expect(page).toMatch(/itemStyle=\{chartTooltipTextPanel\} labelStyle=\{chartTooltipTextPanel\}/);
    expect(page).not.toMatch(/itemStyle=\{chartTooltipText\}/);
  });

  it('builds the index page tooltips from one shared theme object', () => {
    for (const file of tsxFiles('src/cip-protocol')) {
      const src = readFileSync(file, 'utf8');
      const tooltips = (src.match(/<Tooltip\b/g) ?? []).length;
      const themed = (src.split(SPREAD).length - 1) + (src.match(/\bitemStyle=/g) ?? []).length;
      expect(tooltips, file).toBe(themed);
    }
  });
});

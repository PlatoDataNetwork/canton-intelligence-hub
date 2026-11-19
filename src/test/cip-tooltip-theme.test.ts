import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';

const DIR = 'src/cip-protocol';
const SPREAD = '{...chartTooltipProps}';

describe('CIP chart tooltip theming', () => {
  it('colours tooltip label and row text with the popover foreground', () => {
    const theme = readFileSync(`${DIR}/chartTheme.ts`, 'utf8');
    expect(theme).toContain('export const chartTooltipText = { color: "var(--popover-foreground)" }');
    expect(theme).toMatch(/itemStyle:\s*chartTooltipText/);
    expect(theme).toMatch(/labelStyle:\s*chartTooltipText/);
    // A hard-coded white would go unreadable the moment the tooltip turns light.
    expect(theme).not.toMatch(/color:\s*["']#(?:fff|FFF)/);
  });

  it('gives every recharts tooltip in the index module those colours', () => {
    const files = readdirSync(DIR).filter((f) => f.endsWith('.tsx'));
    expect(files.length).toBeGreaterThan(0);
    const offenders: string[] = [];
    for (const file of files) {
      const src = readFileSync(`${DIR}/${file}`, 'utf8');
      const tooltips = (src.match(/<Tooltip\b/g) ?? []).length;
      const themed = (src.split(SPREAD).length - 1) + (src.match(/\bitemStyle=/g) ?? []).length;
      if (tooltips !== themed) offenders.push(`${file}: ${tooltips} tooltip(s), ${themed} with item colour`);
    }
    expect(offenders).toEqual([]);
  });
});

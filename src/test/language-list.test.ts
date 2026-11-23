import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { LANGUAGES } from '@/lib/languages';

/*
 * Rule: the language menu is listed alphabetically by English name, in the
 * dashboard and on the website, from one shared list so the two can't drift.
 */

const names = LANGUAGES.map(([, label]) => label);
const codes = LANGUAGES.map(([code]) => code);

describe('language menu list', () => {
  it('is sorted alphabetically by English name', () => {
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)));
    expect(names[0]).toBe('Arabic');
    expect(names[names.length - 1]).toBe('Vietnamese');
  });

  it('has no duplicate names or codes', () => {
    expect(new Set(names).size).toBe(names.length);
    expect(new Set(codes).size).toBe(codes.length);
  });

  it('labels every entry in English', () => {
    for (const label of names) expect(label).toMatch(/^[\x20-\x7E()]+$/);
  });

  it('offers Chinese once, as Simplified, with no variant in the name', () => {
    const chinese = LANGUAGES.filter(([, label]) => label.startsWith('Chinese'));
    expect(chinese).toEqual([['zh-CN', 'Chinese']]);
    expect(codes).not.toContain('zh-TW');
  });

  it('is consumed by both menus from the shared list', () => {
    const dash = readFileSync('src/components/PartnerBar.tsx', 'utf8');
    const site = readFileSync('src/components/site/LangMenu.tsx', 'utf8');
    expect(dash).toContain('@/lib/languages');
    expect(site).toContain('@/lib/languages');
    expect(dash).not.toMatch(/const LANGUAGES/);
    expect(site).not.toMatch(/const L:/);
  });
});

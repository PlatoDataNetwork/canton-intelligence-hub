import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/* Rule from the user: every research piece is authored by Canton Signals.
   This guards the published article bodies, the catalogs the list pages read,
   and the publisher scripts that generate future reports. */

const RESEARCH = 'public/canton/research';

function htmlFiles(dir: string): string[] {
  const out: string[] = [];
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) out.push(...htmlFiles(full));
    else if (name.endsWith('.html')) out.push(full);
  }
  return out;
}

const bodies = htmlFiles(RESEARCH);

describe('Research author credit', () => {
  it('finds the published article bodies', () => {
    expect(bodies.length).toBeGreaterThan(100);
  });

  it('credits Canton Signals in every About the author block', () => {
    for (const f of bodies) {
      const html = readFileSync(f, 'utf8');
      for (const m of html.matchAll(/About the author<\/h2><p><strong>([^<]+)<\/strong>/g)) {
        expect(m[1] ?? '', f).toBe('Canton Signals');
      }
    }
  });

  it('never names another author in a byline or disclosure', () => {
    for (const f of bodies) {
      const html = readFileSync(f, 'utf8');
      expect(html, f).not.toContain('Canton Research');
      for (const m of html.matchAll(/<p class="rs-byline">By ([^·<]+)·/g)) {
        expect((m[1] ?? '').trim(), f).toBe('Canton Signals');
      }
    }
  });

  it('names Canton Signals as the author in every catalog that carries one', () => {
    for (const name of ['core-2026', 'library-2026', 'rwa-2026', 'validators-2026', 'deepdives-2026']) {
      const items = JSON.parse(readFileSync(`${RESEARCH}/${name}.json`, 'utf8')) as { author?: string }[];
      expect(items.length).toBeGreaterThan(0);
      for (const item of items) {
        expect(item.author, `${name} ${item.author}`).toBe('Canton Signals');
      }
    }
  });

  it('keeps the publisher scripts writing Canton Signals', () => {
    for (const script of [
      'scripts/publish-company-deepdive.py',
      'scripts/publish-hypernative-deepdive.py',
      'scripts/publish-cf-deepdive.py',
      'scripts/publish-deepdive.py',
      'scripts/publish-research.py',
      'scripts/publish-rwa.py',
      'scripts/publish-validators.py',
      'scripts/showcase-generate.py',
      'scripts/deepdive_disclosure.py',
    ]) {
      const text = readFileSync(script, 'utf8');
      expect(text, script).not.toMatch(/<strong>Canton Research<\/strong>/);
      expect(text, script).not.toContain('produced independently by Canton Research');
      expect(text, script).not.toContain('Conflicts. Canton Research');
    }
  });
});

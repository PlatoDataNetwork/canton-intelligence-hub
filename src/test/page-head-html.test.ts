import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * package.json sets "sideEffects": false, so a bare `import "@/components/site/page-head-html"`
 * is dropped from production builds and the legacy scripts fall back to a shorter heading.
 * The helper must therefore be installed through a binding the consumer actually calls.
 */
const tsFiles: string[] = [];
(function walk(dir: string) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) walk(full);
    else if (/\.tsx?$/.test(entry)) tsFiles.push(full);
  }
})('src');

const consumers = tsFiles
  .filter((f) => !f.startsWith(join('src', 'test')))
  .filter((f) => /from ["']@\/components\/site\/page-head-html["']|import ["']@\/components\/site\/page-head-html["']/.test(readFileSync(f, 'utf8')));

describe('shared page heading reaches production builds', () => {
  it('is imported by at least the dashboard, feed and calendar entry points', () => {
    expect(consumers.length).toBeGreaterThanOrEqual(3);
  });

  it('is never imported only for its side effect', () => {
    expect(consumers.filter((f) => /import ["']@\/components\/site\/page-head-html["']/.test(readFileSync(f, 'utf8')))).toEqual([]);
  });

  it('is installed by a call every consumer makes', () => {
    for (const f of consumers) expect(readFileSync(f, 'utf8')).toMatch(/installPageHeadHtml\(\);/);
  });
});

import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const app = readFileSync('public/canton/app.js', 'utf8');
const foundation = readFileSync('public/canton/research/canton-foundation-deep-dive.article.html', 'utf8');
const digital = readFileSync('public/canton/research/digital-asset-deep-dive.article.html', 'utf8');
const css = readFileSync('src/styles.css', 'utf8');

/* The report header is fixed by the user: the byline sits under the title in body text,
   the disclaimer is an ordinary section, and the old "author · date" line is gone. */
describe('Deep-dive report header', () => {
  it('drops the author · date line under the title', () => {
    expect(app).not.toContain('<p class="lede">${esc(d.author)} · ${esc(d.date)}</p>');
  });

  it('moves the report byline directly under the page title', () => {
    expect(app).toContain("const by = art.querySelector('.rs-byline')");
    expect(app).toContain("view.querySelector('h1').insertAdjacentElement('afterend', by)");
  });

  it('opens every deep dive with the byline, then a plain Disclaimer section', () => {
    for (const body of [foundation, digital]) {
      expect(body.startsWith('<p class="rs-byline">By Infiniti Canton Research · Published')).toBe(true);
      expect(body).toContain('<h2>Disclaimer</h2><p>Independent research created with the assistance of AI.');
      expect(body).not.toContain('rs-note');
      expect(body).not.toContain('rs-pubmeta');
    }
  });

  it('styles the byline like body text and leaves the disclaimer unboxed', () => {
    expect(css).toMatch(/\.rs-byline\s*\{[^}]*font-size:\s*16px/);
    expect(css).not.toContain('.rs-article .rs-note');
    expect(css).not.toContain('.rs-article .rs-pubmeta');
  });
});

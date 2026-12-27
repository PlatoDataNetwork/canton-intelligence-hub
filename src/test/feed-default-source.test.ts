import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';

const source = readFileSync('public/canton/feed.js', 'utf8');
const slice = (from: string, to: string) => { const a = source.indexOf(from); return source.slice(a, source.indexOf(to, a)); };

/* The feed's own filter state and helpers, run outside the page. */
function feed(search = '') {
  const code = [
    slice('  const state = {', '  const $ = '),
    slice('  const needsArchive = ', '  function ensureArchive'),
    slice('  const SOURCE_VALUES = ', '  const reduceMotion = '),
    'const hasFilters = () => !!(state.q || state.source || state.pub || state.project || state.topic || state.cat || state.ver || state.imp || state.time);',
    '({ state, needsArchive, hasFilters, sourceFromLink, plainText })',
  ].join('\n');
  return runInNewContext(code, { readView: () => 'list', location: { search }, URLSearchParams }) as {
    state: Record<string, unknown>; needsArchive: () => boolean; hasFilters: () => boolean; sourceFromLink: () => string; plainText: (v: unknown) => string;
  };
}

describe('Signals source filter default', () => {
  it('opens on All sources, with nothing to clear and without asking for the whole archive', () => {
    const f = feed();
    expect(f.state['source']).toBe('');
    expect(f.hasFilters()).toBe(false);
    expect(f.needsArchive()).toBe(false);
    expect(f.state['limit']).toBe(60);
  });
  it('keeps the same filter check the Clear filters button uses', () => {
    expect(source).toContain("clearBtn.disabled = !(state.q || state.source || state.pub || state.project || state.topic || state.cat || state.ver || state.imp || state.time)");
    expect(source).not.toContain("source: 'gen:infiniti'");
    expect(source).not.toContain("state.source !== 'gen:infiniti'");
  });
  it('Clear filters returns to All sources', () => {
    const clear = slice("if (e.target.closest('[data-feed-clear]'))", 'paint(); return; }');
    expect(clear).toContain("state.source = '';");
    expect(clear).toContain("$('#feedSource').value = '';");
  });
  it('a chosen source counts as a filter and loads the archive', () => {
    const f = feed();
    f.state['source'] = 'gen:infiniti';
    expect(f.hasFilters()).toBe(true);
    expect(f.needsArchive()).toBe(true);
  });
  it('a link that names a source still selects it', () => {
    expect(feed('?source=infiniti').sourceFromLink()).toBe('gen:infiniti');
    expect(feed('?source=github').sourceFromLink()).toBe('type:github');
    expect(feed('?source=type:web').sourceFromLink()).toBe('type:web');
    expect(feed('?source=canton').sourceFromLink()).toBe('host:canton.network');
    expect(feed('?source=unknown').sourceFromLink()).toBe('');
    expect(feed('').sourceFromLink()).toBe('');
  });
  it('does not restore a list state saved under the old default', () => {
    expect(source).toContain("const NAV_KEY = 'ci-canton-feed-nav-v2'");
  });
});

describe('Signals card summaries', () => {
  const { plainText } = feed();
  it('turns GitHub release markdown into plain words', () => {
    const md = "## What's Changed\n\n* Add `--dry-run` to **submit** by @dev in [#412](https://github.com/o/r/pull/412)\n\n```sh\ncurl -fsSL https://example.com/install.sh | sh\n```\n\n**Full Changelog**: https://github.com/o/r/compare/v1...v2";
    const out = plainText(md);
    expect(out).toBe("What's Changed Add --dry-run to submit by @dev in #412 curl -fsSL https://example.com/install.sh sh Full Changelog: https://github.com/o/r/compare/v1...v2");
    expect(out).not.toMatch(/```|##|\]\(|\*\*|`/);
  });
  it('drops tables, images, quotes, task boxes and HTML', () => {
    expect(plainText('> Back up first.\n\n| Setting | Default |\n|---|---|\n| replicas | 3 |\n\n![d](https://x/y.png)\n- [x] Done\n<a href="https://x">notes</a>')).toBe('Back up first. Setting Default replicas 3 Done notes');
  });
  it('leaves ordinary sentences alone', () => {
    const text = 'Super validators approved the proposal with 81% in favour - a 3 * 2 split, snake_case_name kept.';
    expect(plainText(text)).toBe(text);
  });
  it('clamps cards to a three-line title and a four-line summary', () => {
    const css = readFileSync('public/canton/feed.css', 'utf8');
    expect(css).toMatch(/\.feed-list-cards \.feed-card \.feed-item-title\{[^}]*line-clamp:3/);
    expect(css).toMatch(/\.feed-list-cards \.feed-card \.feed-item-desc\{[^}]*line-clamp:4/);
    expect(source).toContain("lh * (el.closest('.feed-list-cards') ? 4 : 3) + 2");
  });
});

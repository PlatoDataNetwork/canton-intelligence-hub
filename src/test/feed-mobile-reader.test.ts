import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { describe, expect, it, vi } from 'vitest';

const source = readFileSync('public/canton/feed.js', 'utf8');
const start = source.indexOf('  function revealMobileArticle() {');
const helper = source.slice(start, source.indexOf('  function bind()', start));
function reveal(width: number, parent: object | null = null) {
  const pane = { scrollTop: 480, parentElement: parent, getBoundingClientRect: () => ({ top: 680 }), scrollIntoView: vi.fn() };
  runInNewContext(helper + '\nrevealMobileArticle();', { window: { innerWidth: width }, $: () => pane, getComputedStyle: () => ({ overflowY: 'auto' }) });
  return pane;
}
describe('mobile Signal card reader', () => {
  it('resets article reading and brings it below the native page header', () => {
    const page = { scrollTop: 200, scrollHeight: 2000, clientHeight: 651, parentElement: null, getBoundingClientRect: () => ({ top: 96 }), scrollTo: vi.fn() };
    const pane = reveal(440, page);
    expect(pane.scrollTop).toBe(0);
    expect(page.scrollTo).toHaveBeenCalledWith({ top: 772, behavior: 'instant' });
    expect(pane.scrollIntoView).not.toHaveBeenCalled();
  });
  it('brings standalone mobile articles into view and resets their reading position', () => {
    const pane = reveal(390);
    expect(pane.scrollTop).toBe(0);
    expect(pane.scrollIntoView).toHaveBeenCalledWith({ behavior: 'instant', block: 'start' });
  });
  it('leaves desktop split-pane scrolling unchanged', () => {
    const pane = reveal(1280);
    expect(pane.scrollTop).toBe(480);
    expect(pane.scrollIntoView).not.toHaveBeenCalled();
  });
});

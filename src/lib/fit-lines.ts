/**
 * Trim clamped text so it ends on a whole word instead of being sliced mid-word
 * by the CSS line clamp (which also draws the "…" the reader asked to avoid).
 *
 * The element keeps its original text in a data attribute, so the same call can
 * be repeated after a resize or a page change without losing words.
 */
const FULL = "data-full-text";

function lineHeightPx(el: HTMLElement) {
  const cs = getComputedStyle(el);
  const lh = parseFloat(cs.lineHeight);
  const fs = parseFloat(cs.fontSize) || 14;
  return Number.isFinite(lh) && lh > 0 ? lh : fs * 1.2;
}

/** Longest whole-word prefix of `words` that still renders inside `budget` px. */
function fitWords(el: HTMLElement, words: string[], budget: number) {
  let lo = 0;
  let hi = words.length;
  const probe = (n: number) => {
    el.textContent = words.slice(0, n).join(" ");
    return el.scrollHeight <= budget;
  };
  // A single word can still be taller than the budget; then nothing fits.
  if (!probe(1)) return "";
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (probe(mid)) lo = mid;
    else hi = mid - 1;
  }
  return words.slice(0, lo).join(" ");
}

/**
 * @param root  container holding the clamped elements
 * @param sel   selector for the clamped elements
 * @param lines number of lines the CSS clamp allows
 */
export function fitClampedText(root: HTMLElement, sel: string, lines: number) {
  const cs = getComputedStyle(root);
  if (cs.display === "none") return;
  for (const el of Array.from(root.querySelectorAll<HTMLElement>(sel))) {
    if (!el.textContent) continue;
    const full = el.getAttribute(FULL) ?? el.textContent;
    el.setAttribute(FULL, full);
    // Always measure the original text: a previously trimmed element would
    // otherwise look like it fits and never grow back when the layout widens.
    el.textContent = full;
    const style = getComputedStyle(el);
    const pad = parseFloat(style.paddingTop) + parseFloat(style.paddingBottom);
    const budget = lineHeightPx(el) * lines + 1 + pad;
    const words = full.trim().split(/\s+/);
    if (el.scrollHeight <= budget) continue;
    const next = fitWords(el, words, budget);
    // A trimmed prefix must not end on a dangling dash or comma left by the cut.
    el.textContent = (next || full).replace(/\s+[-–—,;:]+$/, "");
  }
}

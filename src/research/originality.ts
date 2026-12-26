/* What "in our own words" means in code, shared by the check on every rewrite and by the one correction a rewrite
   may get. Pure; no I/O. The check and the list of copied passages use the same matching, so they always agree. */

/** A run of this many consecutive words that also stands in the source counts as copied. */
export const COPY_RUN_WORDS = 14;

type Word = { word: string; from: number; to: number };
/** Lower-case words of letters and digits, with where each one stands in the lower-cased text. */
function wordsOf(lower: string): Word[] {
  const out: Word[] = [];
  for (const m of lower.matchAll(/[a-z0-9]+/g)) out.push({ word: m[0], from: m.index, to: m.index + m[0].length });
  return out;
}

/** The copied passages of `markdown`, as they stand in it: every run of COPY_RUN_WORDS or more consecutive words
    that also appears in `source`, overlapping runs merged into one passage. Empty when nothing is copied. */
export function copiedPassages(markdown: string, source: string): string[] {
  const N = COPY_RUN_WORDS, lower = markdown.toLowerCase();
  const src = wordsOf(source.toLowerCase()).map((w) => w.word), out = wordsOf(lower);
  if (src.length < N || out.length < N) return [];
  const seen = new Set<string>();
  for (let i = 0; i + N <= src.length; i++) seen.add(src.slice(i, i + N).join(" "));
  const copied = new Uint8Array(out.length);
  for (let i = 0; i + N <= out.length; i++) if (seen.has(out.slice(i, i + N).map((w) => w.word).join(" "))) copied.fill(1, i, i + N);
  // Lower-casing changes the length of a few rare letters; then the positions belong to the lower-cased text.
  const text = lower.length === markdown.length ? markdown : lower;
  const passages: string[] = [];
  for (let i = 0; i < out.length; i++) {
    if (!copied[i]) continue;
    let end = i;
    while (end + 1 < out.length && copied[end + 1]) end++;
    passages.push(text.slice(out[i]!.from, out[end]!.to));
    i = end;
  }
  return passages;
}

/** Every figure in a text, once each: thousands separators dropped, list numbering ("1. ", "2) ") ignored. */
export function numbersIn(text: string): string[] {
  const found = text.replace(/^[ \t>]*\d+[.)][ \t]+/gm, "").match(/\d+(?:[.,]\d+)*/g) ?? [];
  return [...new Set(found.map((n) => n.replace(/,/g, "")))].sort();
}

/** Figures that a corrected text lost or gained compared with the first version. Both empty: the facts survived. */
export function numberChanges(before: string, after: string): { missing: string[]; added: string[] } {
  const a = numbersIn(before), b = numbersIn(after), inA = new Set(a), inB = new Set(b);
  return { missing: a.filter((n) => !inB.has(n)), added: b.filter((n) => !inA.has(n)) };
}

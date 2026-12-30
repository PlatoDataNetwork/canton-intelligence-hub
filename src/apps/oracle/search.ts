import type { Doc } from "./types";

export const fold = (s: string) => s.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
type Entry = { doc: Doc; title: string; body: string; words: string[] };
export type Index = Entry[];
export const buildIndex = (docs: Doc[]): Index => docs.map((doc) => {
  const title = fold(doc.title), body = fold(`${doc.tags} ${doc.text}`);
  return { doc, title, body, words: [...new Set(`${title} ${body}`.split(" "))] };
});

/** One letter wrong, missing, added or swapped with its neighbour. */
export function near(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  if (a.length === b.length) return a.slice(i + 1) === b.slice(i + 1) || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
  return a.length > b.length ? a.slice(i + 1) === b.slice(i) : a.slice(i) === b.slice(i + 1);
}
function score(e: Entry, terms: string[], phrase: string, loose: boolean): number {
  let total = 0;
  const title = ` ${e.title} `;
  for (const t of terms) {
    if (title.includes(` ${t} `)) total += 12;
    else if (title.includes(` ${t}`)) total += 8;
    else if (t.length > 3 && e.title.includes(t)) total += 5;
    else if (` ${e.body}`.includes(` ${t}`)) total += 3;
    else if (loose && t.length > 3 && e.words.some((w) => w[0] === t[0] && near(w, t))) total += 1;
    else return 0;
  }
  return total + (e.title === phrase ? 60 : title.startsWith(` ${phrase} `) ? 25 : e.title.includes(phrase) ? 10 : 0);
}
/** Every word must match. Misspellings are tried only when nothing matches as typed. */
export function search(index: Index, query: string): Doc[] {
  const phrase = fold(query), terms = [...new Set(phrase.split(" ").filter(Boolean))].slice(0, 10);
  if (!terms.length) return [];
  const run = (loose: boolean) => index.map((e) => ({ e, s: score(e, terms, phrase, loose) })).filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s || a.e.title.localeCompare(b.e.title)).map((x) => x.e.doc);
  const exact = run(false);
  return exact.length ? exact : run(true);
}
/** Text split for highlighting: odd parts are matches. Shown as plain text, never as markup. */
export function highlight(text: string, query: string): string[] {
  const terms = fold(query).split(" ").filter((t) => t.length > 1).sort((a, b) => b.length - a.length);
  return terms.length ? text.split(new RegExp(`(${terms.join("|")})`, "gi")) : [text];
}

/** Keyword rules: words, "quoted phrases", AND, OR and brackets. Words side by side must all appear; AND binds tighter than OR. */
export type Query = { type: "term"; text: string } | { type: "and" | "or"; parts: Query[] };
export type Parsed = { ok: true; query: Query } | { ok: false; error: string };
export const MAX_QUERY = 200, MAX_TERMS = 20;

const fold = (s: string) => s.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
type Token = { kind: "term"; text: string } | { kind: "and" | "or" | "(" | ")" };

function tokens(input: string): Token[] | string {
  const out: Token[] = [], s = input.replace(/[“”„«»]/g, '"');
  for (let i = 0; i < s.length;) {
    const c = s[i]!;
    if (/\s/.test(c)) { i++; continue; }
    if (c === "(" || c === ")") { out.push({ kind: c }); i++; continue; }
    let raw: string, quoted = false;
    if (c === '"') {
      const end = s.indexOf('"', i + 1);
      if (end < 0) return "A quoted phrase is missing its closing quote.";
      raw = s.slice(i + 1, end); i = end + 1; quoted = true;
    } else {
      const m = /^[^\s()"]+/.exec(s.slice(i))!;
      raw = m[0]; i += raw.length;
    }
    if (!quoted && /^(and|or)$/i.test(raw)) { out.push({ kind: raw.toLowerCase() as "and" | "or" }); continue; }
    const text = fold(raw);
    if (!text) return quoted ? "A quoted phrase needs at least one letter or number." : `“${raw}” has no letters or numbers to look for.`;
    out.push({ kind: "term", text });
  }
  return out;
}

export function parseQuery(input: string): Parsed {
  const fail = (error: string): Parsed => ({ ok: false, error });
  if (!input.trim()) return fail("Enter at least one word.");
  if (input.length > MAX_QUERY) return fail(`Keep the rule under ${MAX_QUERY} characters.`);
  const list = tokens(input);
  if (typeof list === "string") return fail(list);
  if (list.filter((t) => t.kind === "term").length > MAX_TERMS) return fail(`Use at most ${MAX_TERMS} words or phrases.`);
  let at = 0;
  const join = (type: "and" | "or", parts: Query[]): Query => (parts.length === 1 ? parts[0]! : { type, parts });
  const any = (): Query => {
    const parts = [all()];
    while (list[at]?.kind === "or") { at++; parts.push(all()); }
    return join("or", parts);
  };
  const all = (): Query => {
    const parts = [one()];
    for (;;) {
      const k = list[at]?.kind;
      if (k === "and") { at++; parts.push(one()); } else if (k === "term" || k === "(") parts.push(one()); else return join("and", parts);
    }
  };
  const one = (): Query => {
    const t = list[at++];
    if (!t) throw new Error("Add a word after AND or OR.");
    if (t.kind === "term") return { type: "term", text: t.text };
    if (t.kind === "(") {
      const inner = any();
      if (list[at++]?.kind !== ")") throw new Error("A bracket is missing its partner.");
      return inner;
    }
    throw new Error(t.kind === ")" ? "A bracket is missing its partner." : `${t.kind.toUpperCase()} needs a word on both sides.`);
  };
  try {
    const query = any();
    return at < list.length ? fail("A bracket is missing its partner.") : { ok: true, query };
  } catch (e) { return fail((e as Error).message); }
}

/** Whole words, in order, ignoring case, accents and punctuation. The last word may carry a simple plural. */
const has = (haystack: string, term: string) => {
  const text = ` ${haystack} `;
  return [`${term}`, `${term}s`, `${term}es`].some((t) => text.includes(` ${t} `));
};
export function matches(query: Query, text: string): boolean {
  const hay = fold(text);
  const test = (q: Query): boolean => (q.type === "term" ? has(hay, q.text) : q.type === "and" ? q.parts.every(test) : q.parts.some(test));
  return test(query);
}

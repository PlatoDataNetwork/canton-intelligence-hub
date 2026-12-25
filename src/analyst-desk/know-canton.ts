// "Know Canton": questions built only from the Registry's own figures and one-line descriptions, so every answer is checkable.

export type Card = { id: string; name: string; cat?: string; line?: string; repos?: number; commits?: number; people?: number };
export type Round =
  | { kind: "more"; ask: string; options: [Card, Card]; answer: string; fact: string }
  | { kind: "who"; ask: string; clue: string; options: Card[]; answer: string; fact: string };

type Rand = () => number;
const pick = <T,>(list: T[], rand: Rand): T => list[Math.min(list.length - 1, Math.floor(rand() * list.length))]!;
const words = (s: string): string[] => s.toLowerCase().match(/[a-z0-9]{3,}/g) ?? [];

/** A description that names its own company would give the answer away. */
export const givesAway = (c: Card) => {
  const line = (c.line ?? "").toLowerCase();
  return line.includes(c.name.toLowerCase()) || words(c.name).some((w) => words(line).includes(w));
};

export function nextRound(cards: Card[], seen: ReadonlySet<string>, rand: Rand = Math.random): Round | null {
  const coders = cards.filter((c) => (c.commits ?? 0) > 0);
  const known = cards.filter((c) => (c.line?.length ?? 0) > 30 && c.cat && !givesAway(c));
  const more = (): Round | null => {
    if (coders.length < 2) return null;
    for (let i = 0; i < 60; i++) {
      const a = pick(coders, rand), b = pick(coders, rand);
      const hi = Math.max(a.commits!, b.commits!), lo = Math.min(a.commits!, b.commits!);
      // Equal counts are usually two entries sharing one GitHub account; near-ties are a coin toss, not knowledge.
      if (a.id === b.id || hi < lo * 1.25 || seen.has(a.id) || seen.has(b.id)) continue;
      const win = a.commits === hi ? a : b, lose = win === a ? b : a;
      return {
        kind: "more", ask: "Who made more public commits in the last 12 months?", options: [a, b], answer: win.id,
        fact: `${win.name}: ${hi.toLocaleString("en-US")} commits. ${lose.name}: ${lo.toLocaleString("en-US")}. Counted in the repositories we analyse.`,
      };
    }
    return null;
  };
  const who = (): Round | null => {
    if (known.length < 4) return null;
    for (let i = 0; i < 60; i++) {
      const c = pick(known, rand);
      if (seen.has(c.id)) continue;
      // Wrong options come from other categories, so only one of the four fits the clue.
      const others = known.filter((o) => o.cat !== c.cat);
      const options = [c];
      for (let j = 0; j < 60 && options.length < 4; j++) {
        const o = pick(others, rand);
        if (!options.some((x) => x.id === o.id)) options.push(o);
      }
      if (options.length < 4) return null;
      for (let j = options.length - 1; j > 0; j--) {
        const k = Math.floor(rand() * (j + 1));
        [options[j], options[k]] = [options[k]!, options[j]!];
      }
      return { kind: "who", ask: "Which company is this?", clue: c.line!, options, answer: c.id, fact: `${c.name} is listed under ${c.cat}.` };
    }
    return null;
  };
  return rand() < 0.5 ? more() ?? who() : who() ?? more();
}

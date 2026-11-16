// @ts-nocheck — imported SIP code, kept close to the source project.
// Decode common HTML entities that upstream feeds (YouTube API, RSS, news
// providers) frequently return in titles/snippets. Handles named entities,
// decimal (&#39;) and hex (&#x27;) numeric refs.
const NAMED: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  ndash: "–",
  mdash: "—",
  hellip: "…",
  lsquo: "\u2018",
  rsquo: "\u2019",
  ldquo: "\u201C",
  rdquo: "\u201D",
};

export function decodeHtmlEntities(input: string | null | undefined): string {
  if (!input) return "";
  return String(input).replace(
    /&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g,
    (match, entity: string) => {
      if (entity[0] === "#") {
        const isHex = entity[1] === "x" || entity[1] === "X";
        const code = parseInt(entity.slice(isHex ? 2 : 1), isHex ? 16 : 10);
        if (Number.isFinite(code)) {
          try {
            return String.fromCodePoint(code);
          } catch {
            return match;
          }
        }
        return match;
      }
      const lower = entity.toLowerCase();
      return NAMED[lower] ?? match;
    },
  );
}

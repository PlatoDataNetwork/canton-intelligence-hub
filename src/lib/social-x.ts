import { socialHashtags } from "./social-hashtags";

/** Conservative X length: t.co URLs cost 23; non-ASCII characters cost at most two. */
export function xLength(text: string): number {
  return Array.from(text.replace(/https?:\/\/\S+/g, "x".repeat(23))).reduce((n, c) => n + ((c.codePointAt(0) ?? 0) > 127 ? 2 : 1), 0);
}

export function xFit(text: string, budget: number): string {
  if (xLength(text) <= budget) return text;
  let out = "";
  for (const c of text) {
    if (xLength(out + c + "…") > budget) break;
    out += c;
  }
  return out.trimEnd() + "…";
}

/** Six-headline briefings become a reply thread, never silently dropping headlines or links. */
export function xPostParts(text: string): string[] {
  const blocks = text.split("\n\n");
  const head = blocks[0] ?? "";
  if (!head.startsWith("Canton Briefings >>")) {
    if (xLength(text) > 280) throw new Error("X signal exceeds 280 characters");
    return [text];
  }
  return blocks.slice(1).filter((b) => /^\d+\. /.test(b)).flatMap((block) => {
    const lines = block.split("\n");
    const title = lines[0] ?? "";
    const url = lines[1] ?? "";
    const summary = (lines[2] ?? "").trim();
    if (!/^https:\/\/canton\.w3ai\.io\/(signals|feed)\//.test(url)) throw new Error("Invalid briefing article URL");
    const fit = xBriefingFit(head, title, summary, socialHashtags(title));
    if (!fit) return [];
    return [[head, title, fit.summary, url, fit.tags].filter(Boolean).join("\n\n")];
  });
}

/** Complete sentences (and complete semicolon clauses) of a summary, never fragments: a point inside "$1.15" ends nothing. */
export function completeSentences(text: string): string[] {
  const s = text.replace(/\s+/g, " ").trim();
  const sentences = s.match(/(?:[^.!?]|[.!?](?!["')\]]?(?:\s|$)))+[.!?]["')\]]?(?=\s|$)/g)?.map((x) => x.trim()) ?? [];
  const clauses = sentences.flatMap((x) => (x.includes("; ") ? [x.split("; ")[0]!.trim() + "."] : []));
  return [...sentences, ...clauses].filter((x) => x.split(" ").length >= 5);
}

/** Budget = 280 - headline - 23 per link - hashtags; drop tags (keep #InfinitiMarkets), then use a shorter complete sentence. Never cut. */
export function xBriefingFit(head: string, title: string, summary: string, allTags: string): { summary: string; tags: string } | null {
  const tagList = allTags.split(" ").filter(Boolean);
  const options = completeSentences(summary);
  const budget = (tags: string, sum: string) => 280 - xLength(head) - xLength(title) - 23 - xLength(tags) - 2 * ([title, sum, tags].filter(Boolean).length + 1);
  for (const sum of options) {
    for (let n = tagList.length; n >= 1; n--) {
      const tags = tagList.slice(0, n).join(" ");
      if (xLength(sum) <= budget(tags, sum)) return { summary: sum, tags };
    }
  }
  for (let n = tagList.length; n >= 1; n--) {
    const tags = tagList.slice(0, n).join(" ");
    if (budget(tags, "") >= 0) return { summary: "", tags };
  }
  return null;
}

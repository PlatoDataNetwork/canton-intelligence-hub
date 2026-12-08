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
  return blocks.slice(1).filter((b) => /^\d+\. /.test(b)).map((block) => {
    const lines = block.split("\n");
    const title = lines[0] ?? "";
    const url = lines[1] ?? "";
    const summary = (lines[2] ?? "").trim();
    if (!url.startsWith("https://canton.w3ai.io/feed/")) throw new Error("Invalid briefing article URL");
    const tags = socialHashtags(title);
    // X counts every link as 23 characters (it shows it shortened); headline first, summary fills the rest.
    const room = 280 - xLength(head) - 23 - xLength(tags) - 8;
    const t = xFit(title, Math.min(room, 140));
    const left = room - xLength(t);
    const sum = summary && left > 30 ? xFit(summary, left) : "";
    return [head, t, sum, url, tags].filter(Boolean).join("\n\n");
  });
}
export type Cip = { id: string; title: string; author: string; type: string; status: string; url: string | null };
export type CipList = { cips: Cip[]; readAt: string; stale: boolean };

export const CIP_REPO = "https://github.com/canton-foundation/cips";
export const CIP_INDEX = "https://raw.githubusercontent.com/canton-foundation/cips/main/README.md";

/** Reads the table in the official repository's README. Rows it can't read are skipped, never guessed. */
export function parseCips(markdown: string): Cip[] {
  const out = new Map<string, Cip>();
  for (const line of markdown.split("\n")) {
    if (!/^\s*\|/.test(line)) continue;
    const cells = line.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim().replace(/\s+/g, " "));
    const number = /\bcip-(\d{4})\b/i.exec(cells[0] ?? "")?.[1];
    // Number | Layer | Title | Author | Type | Status. A title may itself hold a bar, so the ends are counted from both sides.
    if (!number || cells.length < 6) continue;
    const status = cells.at(-1)!, type = cells.at(-2)!, author = cells.at(-3)!, title = cells.slice(2, -3).join(" | ").replace(/\.{3}$/, "…");
    if (!title || !status) continue;
    const linked = /\]\(/.test(cells[0]!);
    out.set(number, { id: `CIP-${number}`, title, author, type, status, url: linked ? `${CIP_REPO}/blob/main/cip-${number}/cip-${number}.md` : null });
  }
  return [...out.values()].sort((a, b) => b.id.localeCompare(a.id));
}

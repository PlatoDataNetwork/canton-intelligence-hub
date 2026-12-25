import type { Source } from "@/agent/useAgent";

const key = (u: string) => u.replace(/^https?:\/\/(www\.)?/, "").replace(/[/#?]+$/, "").toLowerCase();
export const hostOf = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return u; } };

/** Everything the analyst opened, split into what the answer links to and what it only read. */
export function sortEvidence(answer: string, sources: Source[] = []) {
  const linked = new Set([...answer.matchAll(/\]\((https?:\/\/[^)\s]+)\)/g)].map((m) => key(m[1]!)));
  const seen = new Set<string>();
  const cited: Source[] = [], read: Source[] = [];
  for (const s of sources) {
    const k = key(s.url);
    if (!k || seen.has(k)) continue;
    seen.add(k);
    (linked.has(k) ? cited : read).push(s);
  }
  return { cited, read };
}

/** The answer as plain sentences, for reading aloud. */
export const spoken = (md: string) =>
  md
    .replace(/^\s*\|.*$/gm, "")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/[*_`#>]+/g, "")
    .replace(/\n{2,}/g, "\n")
    .trim();

export function ago(iso: string | undefined | null, now = Date.now()) {
  const t = Date.parse(iso ?? "");
  if (!t) return "";
  const m = Math.max(0, Math.round((now - t) / 60_000));
  if (m < 1) return "now";
  if (m < 60) return `${m}m`;
  if (m < 48 * 60) return `${Math.round(m / 60)}h`;
  return `${Math.round(m / 1440)}d`;
}

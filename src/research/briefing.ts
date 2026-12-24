/* Canton Signals Briefing (Muse stand-in): pure helpers shared by the 15-minute job and its tests.
   A briefing is one Signal holding 3-4 headline bullets, written in the Muse template:
   stamp line, "- **Headline** — summary (Source)" bullets, then "Original sources:". */
import { DAILY_MAX, type Candidate } from "./story-gate";
import { pickWithinLimits } from "./story-limits.server";
import { feedItemStory, judgeSignal } from "./story-select";

export type BriefCandidate = { id: string; url: string; title: string; description: string; host: string; source_type: string; project_ids: string[]; published_at: string | null; meta: Record<string, unknown> | null };
export type BriefBullet = { headline: string; summary: string; index: number };

export const BRIEF_MIN = 3;
export const BRIEF_MAX = 4;

/** Display name for a candidate's publisher (official Canton feeds get their brand). */
export function sourceNameOf(c: BriefCandidate) {
  const host = (c.host || "").replace(/^www\./, "");
  if (/canton\.network$/.test(host)) return "Canton Network";
  if (/cantonnews\.org$/.test(host)) return "CantonNews";
  if (c.source_type === "github") return `GitHub · ${String(c.meta?.["repo"] ?? host)}`;
  return host;
}

/** Ranking: official Canton news, then Registry company news, then GitHub releases / merged PRs. */
export function briefScore(c: BriefCandidate): number {
  const official = c.meta?.["feed"] === "rss" || /canton\.network$|cantonnews\.org$/.test(c.host || "");
  if (official) return 3;
  if (c.source_type !== "github" && c.project_ids?.length) return 2;
  if (c.source_type === "github" && /\breleased\b|pull request (merged|closed)/i.test(c.title)) return 1;
  return 0;
}

/** Unused rows that pass the shared story gate, at most three per publisher (the network's own hosts excepted) and
   one per event, leaving out events already written in the last 24 hours (`today`). Plain code, before the AI call. */
export function gateCandidates(rows: BriefCandidate[], used: Set<string>, today: { host: string; title: string }[], now?: number) {
  const passing = rows.filter((r) => !used.has(r.id)).flatMap((r): Candidate[] => {
    const story = feedItemStory(r), verdict = judgeSignal(story, undefined, now);
    return verdict.ok ? [{ url: r.url, host: story.host, title: r.title, score: verdict.score, publishedAt: r.published_at ?? "" }] : [];
  });
  const picked = new Set(pickWithinLimits(passing, today, DAILY_MAX).map((c) => c.url));
  return rows.filter((r) => picked.has(r.url));
}

/** Picks up to BRIEF_MAX unused, distinct, rankable candidates (newest first within a rank, one per project). */
export function pickCandidates(rows: BriefCandidate[], used: Set<string>, max = BRIEF_MAX) {
  const seenTitle = new Set<string>(), seenProject = new Set<string>(), out: BriefCandidate[] = [];
  const ranked = rows
    .filter((r) => !used.has(r.id) && r.url?.startsWith("https://") && r.title && briefScore(r) > 0)
    .sort((a, b) => briefScore(b) - briefScore(a) || Date.parse(b.published_at ?? "0") - Date.parse(a.published_at ?? "0"));
  for (const r of ranked) {
    const key = r.title.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
    const proj = r.project_ids?.[0];
    if (seenTitle.has(key) || (proj && seenProject.has(proj))) continue;
    seenTitle.add(key); if (proj) seenProject.add(proj);
    out.push(r);
    if (out.length >= max) break;
  }
  return out;
}

/** Parses "headline ||| summary ||| n" lines from the model; keeps only bullets tied to a real candidate. */
export function parseBullets(text: string, count: number): BriefBullet[] {
  const used = new Set<number>(), out: BriefBullet[] = [];
  for (const line of text.split("\n")) {
    const parts = line.replace(/^[-*\d.\s]+/, "").split("|||").map((s) => s.trim());
    if (parts.length !== 3) continue;
    const index = Number(parts[2]) - 1;
    const [headline, summary] = parts as [string, string];
    if (!Number.isInteger(index) || index < 0 || index >= count || used.has(index)) continue;
    if (headline.length < 8 || headline.length > 140 || summary.length < 40) continue;
    used.add(index);
    out.push({ headline: headline.replace(/\*+/g, ""), summary: summary.replace(/\*+/g, ""), index });
  }
  return out.slice(0, BRIEF_MAX);
}

/** "Nov 23, 2026 · 4:36 AM ET" */
export function etStamp(d: Date) {
  const day = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", month: "short", day: "numeric", year: "numeric" }).format(d);
  const time = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "numeric", minute: "2-digit" }).format(d);
  return `${day} · ${time} ET`;
}

/** Builds the Muse-template markdown plus attribution fields. Returns null when fewer than BRIEF_MIN bullets survive. */
export function buildBriefing(bullets: BriefBullet[], cands: BriefCandidate[], now: Date) {
  if (bullets.length < BRIEF_MIN) return null;
  const links = bullets.map((b) => ({ source: sourceNameOf(cands[b.index]!), url: cands[b.index]!.url }));
  const markdown = [
    `Canton Signal Feed (${etStamp(now)})`,
    "",
    ...bullets.map((b, i) => `- **${b.headline}** — ${b.summary} (${links[i]!.source})`),
    "",
    "Original sources:",
    ...links.map((l) => `${l.source}: ${l.url}`),
  ].join("\n");
  const projects = [...new Set(["canton-network", ...bullets.flatMap((b) => cands[b.index]!.project_ids ?? [])])];
  return { title: bullets[0]!.headline, markdown, links, sourceName: links[0]!.source, sourceUrl: links[0]!.url, projects };
}

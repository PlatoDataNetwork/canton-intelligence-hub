/* How this site's jobs put a story in front of the shared gate (story-gate.ts). Pure; no I/O. */
import { GATE_CONFIG, companiesNamedIn, gateCompaniesFor, isCompanySite } from "@/site/story-gate-site";
import { judgeStory, type GateStory, type GateVerdict } from "./story-gate";

export type FeedItemRow = { url: string; host: string; title: string; description: string; project_ids: string[] | null; published_at: string | null };

/** A Signal Feed row as the gate sees it. */
export function feedItemStory(row: FeedItemRow): GateStory {
  const host = (row.host || "").replace(/^www\./, "").toLowerCase();
  const filed = row.project_ids ?? [];
  return {
    url: row.url, host, title: row.title ?? "", description: row.description ?? "",
    projectIds: filed.length ? filed : companiesNamedIn(`${row.title}\n${row.description}`),
    ownSite: isCompanySite(host, filed), publishedAt: row.published_at,
  };
}

/** The gate with this site's settings; `body` is the text of the original page once it has been read. */
export const judgeSignal = (story: GateStory, body?: string, now?: number): GateVerdict =>
  judgeStory({ ...story, ...(body ? { body } : {}) }, gateCompaniesFor(story.projectIds), GATE_CONFIG, now);

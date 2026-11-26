import { feedStamp } from "./feed-stamp";

/** Provider-independent draft formatting; this function never publishes a post. */
export function formatSocialBriefing(input: {
  timestamp: string;
  headline: string;
  copy: string;
  articleUrl: string;
  sourceName: string;
  sourceUrl: string;
}): string {
  if (Number.isNaN(Date.parse(input.timestamp))) throw new Error("A valid briefing timestamp is required.");
  return [
    `Canton Briefing >> ${feedStamp(input.timestamp)}`,
    input.headline.trim(),
    input.copy.trim(),
    input.articleUrl,
    `Source: ${input.sourceName.trim()} — ${input.sourceUrl}`,
    "Canton Signals. Infiniti Markets LLC.",
  ].join("\n\n");
}
// @ts-nocheck — imported CIP code, kept close to the source project.
// Defense-in-depth scrubber for Ask CIP markdown.
// The `article-summary` edge function asks the model to emit its structured
// sentiment via the `article_sentiment` tool call — some models also dump the
// same payload as literal text in the markdown body. This helper strips any
// such leakage so it never renders in the UI. The edge function scrubs on
// write; this scrubs on read for cached / already-served responses.
export function scrubSentimentBlob(input: string): string {
  if (!input) return input;
  let out = input;

  // 1) Balanced-paren removal of `article_sentiment( ... )` calls.
  for (;;) {
    const start = out.search(/article_sentiment\s*\(/i);
    if (start === -1) break;
    const openIdx = out.indexOf("(", start);
    let depth = 0;
    let end = -1;
    for (let i = openIdx; i < out.length; i++) {
      const ch = out[i];
      if (ch === "(") depth++;
      else if (ch === ")") {
        depth--;
        if (depth === 0) {
          end = i;
          break;
        }
      }
    }
    if (end === -1) {
      out = out.slice(0, start);
      break;
    }
    out = out.slice(0, start) + out.slice(end + 1);
  }

  // 2) Fenced code blocks that only wrap the tool call.
  out = out.replace(/```[a-z]*\s*article_sentiment[\s\S]*?```/gi, "");

  // 3) Stray key:value dumps of the tool payload on their own lines.
  out = out.replace(
    /^\s*"?(score|label|confidence|positive_drivers|negative_drivers|rationale)"?\s*[:=][^\n]*\n?/gim,
    "",
  );

  return out.replace(/\n{3,}/g, "\n\n").trim();
}

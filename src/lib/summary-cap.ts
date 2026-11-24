/**
 * Signal summaries are capped by word count, not by pixels.
 *
 * The reference length is a headline plus one opening sentence — 22 words —
 * so a card never turns into an article. The cap is shared by every surface
 * that shows a signal summary so they all agree.
 *
 * Only tokens containing a letter or a digit count as words, so a headline
 * like "BitSafe — Canton Network Project | CantonNews" is five words and
 * keeps its dashes and pipes when it is shown.
 */
export const MAX_SUMMARY_WORDS = 22;

/** Below this, a leftover budget only ever produces a stub — show no summary. */
export const MIN_SUMMARY_WORDS = 8;

const tokens = (s: string) => (s || "").replace(/\s+/g, " ").trim().split(" ").filter(Boolean);
const isWord = (t: string) => /[A-Za-z0-9]/.test(t);

/** How many real words a piece of text holds (marks like — or | are not words). */
export const countWords = (s: string) => tokens(s).filter(isWord).length;

/**
 * Drop a leading source stamp such as
 * "Canton Signal Feed (Nov 21, 2026 · 7:42 AM ET) - " — the card already
 * shows the source and the date, and the stamp steals words from the cap.
 */
export function stripSourceStamp(body: string | null): string {
  const t = (body || "").replace(/\s+/g, " ").trim();
  const m = t.match(/^([^()]{1,60})\(([^()]{1,60})\)\s*[-–—:]\s*(?=\S)/);
  if (m && m[2] && /\d/.test(m[2])) return t.slice(m[0].length);
  return t;
}

/** Longest whole-word prefix of `text`; ends clean, with an ellipsis when cut. */
export function capWords(text: string, max: number): string {
  const t = tokens(text);
  if (countWords(text) <= max) return t.join(" ");
  if (max <= 0) return "";
  let seen = 0;
  let end = t.length;
  for (let k = 0; k < t.length; k++) {
    if (!isWord(t[k] ?? "")) continue;
    seen++;
    if (seen > max) { end = k; break; }
  }
  const cut = t.slice(0, end);
  while (cut.length && !isWord(cut[cut.length - 1] ?? "")) cut.pop();
  const out = cut.join(" ").replace(/[\s,;:.\-–—|"'")\]]+$/g, "");
  return out ? `${out}…` : "";
}

/**
 * Split a signal into the headline and the summary shown under it.
 * Headline and summary together stay inside `max` words. When the headline
 * alone leaves too little room for a real sentence, no summary is shown.
 */
export function splitSummary(title: string, body: string | null, max = MAX_SUMMARY_WORDS) {
  const t = tokens(title || "").join(" ");
  const used = countWords(t);
  const room = max - used;
  if (room < MIN_SUMMARY_WORDS) return { title: capWords(t, max), body: "" };
  return { title: t, body: capWords(stripSourceStamp(body), room) };
}

import { cleanTitle } from "./blog-list";

/** What a post asks You.com: its headline, without the feed's time stamp or a cut-off ending. */
export function webQuestion(title: string) {
  const out = cleanTitle(title)
    .replace(/[\s,]*(?:…|\.{3})\s*$/, "")
    .replace(/\s+/g, " ")
    .trim();
  return (out || title.trim()).slice(0, 300);
}

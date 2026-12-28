/** What a post asks You.com: its headline, without the feed's time stamp or a cut-off ending. */
export function webQuestion(title: string) {
  const out = title
    .replace(/\s*·\s*[A-Z][a-z]{2} \d{1,2}, \d{4}.*$/, "")
    .replace(/[\s,]*(?:…|\.{3})\s*$/, "")
    .replace(/\s+/g, " ")
    .trim();
  return (out || title.trim()).slice(0, 300);
}

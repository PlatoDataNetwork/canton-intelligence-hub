// Feed attribution line shared by the Intelligence listing pages: "Canton Signal Feed (Nov 15, 2026 · 7:12 PM ET)".
const ET = "America/New_York";

export function feedStamp(d: string | null | undefined): string {
  if (!d) return "Date unavailable";
  const t = Date.parse(d);
  if (Number.isNaN(t)) return "Date unavailable";
  const dt = new Date(t);
  const day = dt.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: ET });
  const time = dt.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: ET });
  return `${day} · ${time} ET`;
}

/** Card summary line: feed name and timestamp, then the stored summary, without doubling the prefix. */
export function withFeedPrefix(desc: string | null | undefined, d: string | null | undefined): string {
  const body = (desc || "").trim();
  const line = `Canton Signal Feed (${feedStamp(d)})`;
  if (!body) return line;
  if (/^canton signal feed\s*\(/i.test(body)) return body;
  return `${line} - ${body}`;
}

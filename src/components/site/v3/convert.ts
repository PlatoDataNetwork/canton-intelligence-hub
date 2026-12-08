/** Browser-side converters for the Simple API (v3) result panel. */
export type V3Row = { dataset: string; id: string; title: string; url: string; published: string; summary: string };

export function rowsFromFeed(dataset: string, feed: unknown): V3Row[] {
  const items = (feed as { items?: unknown[] } | null)?.items;
  if (!Array.isArray(items)) return [];
  return items.map((raw) => {
    const it = raw as Record<string, unknown>;
    const text = typeof it["content_text"] === "string" ? (it["content_text"] as string) : "";
    return {
      dataset,
      id: String(it["id"] ?? ""),
      title: String(it["title"] ?? ""),
      url: String(it["url"] ?? ""),
      published: typeof it["date_published"] === "string" ? (it["date_published"] as string) : "",
      summary: text.replace(/\s+/g, " ").trim().slice(0, 400),
    };
  });
}

const COLS: (keyof V3Row)[] = ["dataset", "id", "title", "url", "published", "summary"];

export function csvCell(v: string): string {
  return /[",\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
}

export function toCsv(rows: V3Row[], disclosure?: string): string {
  const lines = [COLS.join(","), ...rows.map((r) => COLS.map((c) => csvCell(r[c])).join(","))];
  if (disclosure) lines.push("", csvCell(`Disclaimer & Important Disclosures: ${disclosure}`));
  return lines.join("\r\n") + "\r\n";
}

export function toMarkdown(rows: V3Row[], disclosure: string): string {
  const body = rows.map((r) => `## ${r.title || r.id}\n\nDataset: ${r.dataset}\nURL: ${r.url || "—"}\nPublished: ${r.published || "Not recorded"}\n\n${r.summary}`).join("\n\n---\n\n");
  return `# Canton Signals — Simple API export\n\n${body}\n\n---\n\n## Disclaimer & Important Disclosures\n\n${disclosure}\n`;
}

export function toJson(rows: V3Row[], disclosure: string): string {
  return JSON.stringify({ source: "https://canton.w3ai.io", generated_at: new Date().toISOString(), count: rows.length, items: rows, disclosure }, null, 2);
}

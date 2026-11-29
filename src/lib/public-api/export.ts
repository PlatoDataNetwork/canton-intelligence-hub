/** Browser-safe export contract and formatters. Never includes credentials or private exchanges. */
export const SILOS = [
  ["signals", "Signal articles", "Published articles and original-source attribution"],
  ["registry", "Project Registry", "Company profiles, roles and links"],
  ["showcase", "Showcase", "Company profiles with full narrative text"],
  ["research", "Research", "Reports, deep dives and references"],
  ["github", "GitHub", "Public repository and activity snapshots"],
  ["developers", "Developers", "Public contributor profiles"],
  ["sources", "Sources", "Company websites and evidence links"],
  ["relationships", "Graph & Galaxy", "Registry nodes and relationship edges"],
  ["validators", "Validators", "Dated validator observations"],
  ["network", "Network", "Dated public chain statistics"],
  ["calendar", "Calendar", "Saved official events"],
] as const;
export type Silo = typeof SILOS[number][0];
export type ExportRecord = { id: string; silo: Silo; title: string; url: string; content_markdown: string; published_at: string | null; source_urls: string[]; snapshot_at: string | null; data: unknown };
export const EXPORT_USAGE = { per_minute: null, per_day: null, policy: "Unlimited export requests for now; results are paginated, not quota-limited." };
export const ATTRIBUTION = "Canton Signals · Infiniti Markets LLC. Preserve original-source attribution. Source copyrights remain with their owners.";
export function parseExport(url: URL) {
  const names = [...new Set((url.searchParams.get("silos") ?? "signals").split(","))];
  if (!names.length || names.some(n => !SILOS.some(([id]) => id === n))) throw new Error("Choose valid silos from the dataset catalog.");
  const page = Number(url.searchParams.get("page") ?? 1), limit = Number(url.searchParams.get("limit") ?? 25);
  if (!Number.isInteger(page) || page < 1 || page > 100000 || !Number.isInteger(limit) || limit < 1 || limit > 100) throw new Error("page must be a positive integer; limit must be 1–100 per dataset.");
  const q = url.searchParams.get("q") ?? "";
  if (q.length > 200) throw new Error("Search must be at most 200 characters.");
  const since = url.searchParams.get("since");
  if (since && (!/^\d{4}-\d{2}-\d{2}T/.test(since) || !Number.isFinite(Date.parse(since)))) throw new Error("since must be an ISO timestamp.");
  return { silos: names as Silo[], page, limit, q, since };
}
const xml = (s: string) => s.replace(/[<>&"']/g, c => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&apos;" })[c] ?? c).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, "");
export function formatExport(format: "md" | "json" | "rss", records: ExportRecord[], metadata: Record<string, unknown>, disclosure: string) {
  if (format === "json") return JSON.stringify({ version: "https://jsonfeed.org/version/1.1", title: "Canton Signals — Data Export", home_page_url: "https://canton.w3ai.io", description: ATTRIBUTION, language: "en", items: records.map(r => ({ id: `${r.silo}:${r.id}`, url: r.url, title: r.title, content_text: r.content_markdown, ...(r.published_at ? { date_published: r.published_at } : {}), authors: [{ name: "Canton Signals" }], tags: [r.silo], _canton: { ...r, attribution: ATTRIBUTION } })), _canton: { ...metadata, attribution: ATTRIBUTION, disclosure } }, null, 2);
  if (format === "rss") return `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:canton="https://canton.w3ai.io/api/data"><channel><title>Canton Signals — Data Export</title><link>https://canton.w3ai.io</link><description>${xml(ATTRIBUTION)}</description><language>en</language>${records.map(r => `<item><guid isPermaLink="false">${xml(`${r.silo}:${r.id}`)}</guid><title>${xml(r.title)}</title><link>${xml(r.url)}</link><category>${r.silo}</category>${r.published_at && Number.isFinite(Date.parse(r.published_at)) ? `<pubDate>${new Date(r.published_at).toUTCString()}</pubDate>` : ""}<description>${xml(r.content_markdown)}</description><canton:data>${xml(JSON.stringify({ ...r, attribution: ATTRIBUTION }))}</canton:data></item>`).join("")}<canton:metadata>${xml(JSON.stringify(metadata))}</canton:metadata><copyright>${xml(ATTRIBUTION)}</copyright><canton:disclosure>${xml(disclosure)}</canton:disclosure></channel></rss>`;
  return `# Canton Signals — Data Export\n\n${ATTRIBUTION}\n\n## Export metadata\n\n\`\`\`json\n${JSON.stringify(metadata, null, 2)}\n\`\`\`\n\n${records.map(r => `## ${r.title}\n\nID: ${r.silo}:${r.id}\nDataset: ${r.silo}\nURL: ${r.url}\nPublished: ${r.published_at ?? "Not recorded"}\nSnapshot: ${r.snapshot_at ?? "Not recorded"}\nSources: ${r.source_urls.join(", ") || "Not supplied"}\n\n${r.content_markdown}\n\n### Structured data\n\n\`\`\`json\n${JSON.stringify(r.data, null, 2)}\n\`\`\``).join("\n\n---\n\n")}\n\n---\n\n## Disclaimer & Important Disclosures\n\n${disclosure}\n`;
}
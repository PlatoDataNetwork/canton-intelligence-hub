/** Title and description tags for a catalogued research report. Uses only the catalogue's own text. */
export type ResearchReport = { id: string; title: string; desc: string };
export type ResearchSeo = { title: string; description: string; url: string };

const LIMIT = 155;

/** The catalogue summary, cut at a word boundary near 155 characters when it is longer. */
export function cutDescription(text: string, limit = LIMIT): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= limit) return clean;
  const head = clean.slice(0, limit);
  const at = head.lastIndexOf(" ");
  return (at > limit * 0.6 ? head.slice(0, at) : head).replace(/[\s,;:.\-–—]+$/, "") + "…";
}

/** Tags for /research/<id>, or null when the catalogue has no such report (or it lacks a title or summary). */
export function researchSeo(reports: readonly ResearchReport[], id: string, site: string): ResearchSeo | null {
  const report = reports.find((r) => r.id === id);
  const title = report?.title?.trim();
  const description = report?.desc ? cutDescription(report.desc) : "";
  if (!report || !title || !description) return null;
  return { title: `${title} | Canton Signals`, description, url: `${site}/research/${report.id}` };
}

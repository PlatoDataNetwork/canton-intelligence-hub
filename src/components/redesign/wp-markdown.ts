/** White-paper markdown renderer, ported unchanged from public/canton/whitepaper.js so the reader shows identical text. */
const slug = (v: string) => v.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const cells = (line: string) => line.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
export const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
function inline(value: string) {
  return esc(value)
    .replace(/\\~/g, "~")
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>')
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/\*([^*\n]+)\*/g, "<em>$1</em>");
}
export function wpMarkdown(source: string) {
  const lines = source.replace(/\r/g, "").split("\n"), headings: { id: string; title: string }[] = [], out: string[] = [];
  let skippedCover = false, inSources = false;
  const seen = new Map<string, number>();
  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i]!.trim();
    if (!skippedCover && /^#\s+/.test(trimmed)) { skippedCover = true; continue; }
    if (skippedCover && !headings.length && /^Nov 11, 2026/.test(trimmed)) continue;
    if (!trimmed) continue;
    const heading = trimmed.match(/^##\s+(.+)$/);
    if (heading) {
      const title = heading[1]!.trim(), base = "wp-" + slug(title), n = (seen.get(base) ?? 0) + 1, id = n > 1 ? `${base}-${n}` : base;
      seen.set(base, n); // Some papers repeat a heading (e.g. two "External references"); keep anchors unique.
      headings.push({ id, title }); inSources = title === "Sources";
      out.push(`<h2 id="${id}" tabindex="-1" class="wp-section-heading">${inline(title)}</h2>`); continue;
    }
    if (/^###\s+/.test(trimmed)) { out.push(`<h3>${inline(trimmed.replace(/^###\s+/, ""))}</h3>`); continue; }
    if (trimmed.startsWith("|")) {
      const rows: string[][] = [];
      while (i < lines.length && lines[i]!.trim().startsWith("|")) { rows.push(cells(lines[i]!)); i++; }
      i--;
      const head = rows.shift() || [];
      if (rows.length && rows[0]!.every((c) => /^:?-{3,}:?$/.test(c.replace(/\s/g, "")))) rows.shift();
      out.push(`<div class="wp-table-scroll" tabindex="0" role="region" aria-label="Table"><table><thead><tr>${head.map((c) => `<th scope="col">${inline(c)}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${inline(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`);
      continue;
    }
    if (/^[-*]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i]!.trim())) { items.push(lines[i]!.trim().replace(/^[-*]\s+/, "")); i++; }
      i--;
      const tag = inSources ? "ol" : "ul";
      out.push(`<${tag}${inSources ? ' class="wp-source-list"' : ""}>${items.map((x) => `<li>${inline(x)}</li>`).join("")}</${tag}>`); continue;
    }
    const para = [trimmed];
    while (i + 1 < lines.length && lines[i + 1]!.trim() && !/^(?:#{1,3}\s+|[-*]\s+|\|)/.test(lines[i + 1]!.trim())) para.push(lines[++i]!.trim());
    out.push(`<p>${inline(para.join(" "))}</p>`);
  }
  const sources = (source.split("## Sources")[1] || "").split("\n").filter((l) => /^[-*]\s+/.test(l.trim())).length;
  return { html: out.join(""), headings, sources };
}

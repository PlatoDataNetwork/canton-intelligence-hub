/** One A4 page per company, laid out from the same briefing the page shows. */
import { jsPDF } from "jspdf";
import { briefingPath, githubLine, longDate, missingLine, type Briefing } from "./build";
import { tagged } from "./tagged-pdf";

const SITE = "https://canton.w3ai.io", M = 44, INK = "#111416", SOFT = "#4a5157", LINE = "#c9ced2";
const SWAP: Record<string, string> = { "\u2010": "-", "\u2011": "-", "\u2012": "-", "\u2212": "-", "\u00a0": " ", "\u202f": " ", "\u2009": " ", "\u200b": "", "\u0141": "L", "\u0142": "l", "\u0110": "D", "\u0111": "d", "\u0131": "i" };
/** The built-in font covers Western European text; other letters lose their accent rather than print wrongly. */
export const printable = (s: string) => [...s].map((c) => { const x = SWAP[c] ?? c; return /^[\x20-\x7e\u00a1-\u00ff\u2013\u2014\u2018\u2019\u201c\u201d\u2022\u2026\u20ac\u2122\u0152\u0153\u0160\u0161\u0178\u017d\u017e]*$/.test(x) ? x : x.normalize("NFKD").replace(/[^\x20-\x7e]/g, ""); }).join("");

export function briefingPdf(b: Briefing): { pdf: jsPDF; bottom: number; limit: number } {
  // A crowded briefing gives up its oldest stories first, so it always stays on one page.
  for (let n = b.stories.length; ; n--) { const r = draw(b, n); if (r.bottom <= r.limit || n <= 1) return r; }
}

function draw(b: Briefing, stories: number) {
  const pdf = new jsPDF({ unit: "pt", format: "a4", compress: true }), W = pdf.internal.pageSize.getWidth(), H = pdf.internal.pageSize.getHeight(), t = tagged(pdf, `${b.name}: Canton company briefing`);
  const gap = 26, side = 168, main = W - M * 2 - gap - side, sx = M + main + gap, limit = H - 74;
  type El = Parameters<typeof t.mark>[0];
  const style = (size: number, bold = false, colour = INK) => { pdf.setFont("helvetica", bold ? "bold" : "normal"); pdf.setFontSize(size); pdf.setTextColor(colour); };
  /** Writes wrapped text and returns the next free line. */
  const put = (el: El, text: string, x: number, y: number, w: number, size: number, o: { bold?: boolean; colour?: string; lead?: number; url?: string; label?: string } = {}) => {
    style(size, o.bold, o.colour); const lead = size * (o.lead ?? 1.4), lines = pdf.splitTextToSize(printable(text), w) as string[];
    t.mark(el, () => lines.forEach((l, i) => pdf.text(l, x, y + size + i * lead)));
    if (o.url) t.link(el, x, y, Math.min(w, Math.max(...lines.map((l) => pdf.getTextWidth(l)))), lines.length * lead, o.url, o.label ?? text);
    return y + lines.length * lead;
  };
  const rule = (x: number, y: number, w: number, c = LINE, h = 0.6) => t.decor(() => { pdf.setDrawColor(c); pdf.setLineWidth(h); pdf.line(x, y, x + w, y); });
  const heading = (text: string, x: number, y: number, w: number) => put(t.add(t.root, "H2"), text, x, y, w, 11, { bold: true }) + 3;

  let y = put(t.add(t.root, "P"), `Company briefing, ${b.category}`, M, 40, W - M * 2, 9.5, { colour: SOFT }) + 4;
  y = put(t.add(t.root, "H1"), b.name, M, y, W - M * 2, b.name.length > 30 ? 23 : 30, { bold: true, lead: 1.12 }) + 5;
  if (b.tagline && b.tagline !== b.about.text) y = put(t.add(t.root, "P"), b.tagline, M, y, W - M * 2 - 40, 12.5, { colour: SOFT }) + 4;
  y += 8; rule(M, y, W - M * 2, INK, 1.4); y += 16; const top = y;

  y = heading("What it does", M, y, main); y = put(t.add(t.root, "P"), b.about.text, M, y, main, 10.2, { lead: 1.48 }) + 16;
  y = heading("On Canton", M, y, main);
  if (b.canton) y = put(t.add(t.root, "P"), b.canton, M, y, main, 10.2, { lead: 1.48 }) + 5;
  y = put(t.add(t.root, "P"), b.listing, M, y, main, 10.2, { lead: 1.48 }) + 16;
  y = heading("Canton news", M, y, main);
  if (!b.stories.length) y = put(t.add(t.root, "P"), "No Canton stories on file name this company in the headline.", M, y, main, 10.2, { colour: SOFT }) + 14;
  else {
    const list = t.add(t.root, "L");
    for (const s of b.stories.slice(0, stories)) {
      const body = t.add(t.add(list, "LI"), "LBody"); y = put(t.add(body, "Link"), s.title, M, y, main, 10.2, { url: s.url, lead: 1.36 });
      y = put(t.add(body, "P"), [s.source, longDate(s.date)].filter(Boolean).join(", "), M, y, main, 8.6, { colour: SOFT }) + 7;
    }
    y += 7;
  }
  if (b.peers.length) { y = heading("Named together with", M, y, main); y = put(t.add(t.root, "P"), `${b.peers.map((p) => p.name).join(", ")}.`, M, y, main, 10.2, { lead: 1.45 }) + 2; y = put(t.add(t.root, "P"), "From shared coverage or shared ownership records. Not proof of a business relationship.", M, y, main, 8.6, { colour: SOFT }); }
  const left = y;

  y = top;
  if (b.roles.length) { y = heading("Network roles", sx, y, side); const list = t.add(t.root, "L"); for (const r of b.roles) y = put(t.add(t.add(list, "LI"), "LBody"), r, sx, y, side, 10) + 1; y += 14; }
  if (b.facts.length) {
    y = heading("Key facts", sx, y, side); const table = t.add(t.root, "Table");
    for (const f of b.facts) { const row = t.add(table, "TR"); y = put(t.add(row, "TH", "/A <</O /Table /Scope /Row>>"), f.label, sx, y, side, 8.6, { colour: SOFT }); y = put(t.add(row, "TD"), f.value, sx, y, side, 10, { lead: 1.32 }) + 6; }
    y += 8;
  }
  if (b.github) { y = heading("Public code", sx, y, side); y = put(t.add(t.root, "P"), githubLine(b.github), sx, y, side, 9.6) + 14; }
  if (b.website) { y = heading("Website", sx, y, side); y = put(t.add(t.add(t.root, "P"), "Link"), b.website.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, ""), sx, y, side, 10, { url: b.website, label: `${b.name} website` }) + 14; }
  if (b.missing.length) y = put(t.add(t.root, "P"), missingLine(b), sx, y, side, 8.6, { colour: SOFT });

  let f = H - 62; rule(M, f, W - M * 2); f += 6;
  const names = [...new Set([...b.sources.map((s) => s.name), ...(b.github ? ["GitHub"] : [])])].join(", ");
  f = put(t.add(t.root, "P"), `Sources: ${names}. Company profile checked ${b.profileDate ? longDate(b.profileDate) : "date unknown"}. Created ${longDate(b.builtAt)}. For information only, not investment advice.`, M, f, W - M * 2, 8, { colour: SOFT });
  put(t.add(t.add(t.root, "P"), "Link"), `canton.w3ai.io${briefingPath(b.slug)}`, M, f, W - M * 2, 8, { url: SITE + briefingPath(b.slug), label: `Current version of the ${b.name} briefing` });
  return { pdf, bottom: Math.max(left, y), limit };
}

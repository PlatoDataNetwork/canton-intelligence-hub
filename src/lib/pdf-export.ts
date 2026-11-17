/**
 * Direct PDF export for research papers, white papers and decks.
 * Renders the live (possibly translated) DOM into fixed A4 pages and rasterises
 * each page, so the saved file keeps the reader's language and the page styling.
 */
import { jsPDF } from "jspdf";
import html2canvas from "html2canvas-pro";

export type DocParts = { cover: string; toc: string; body: string; disclaimer: string; head: string; foot: string };

const A4 = { w: 794, h: 1123 }; // CSS px at 96dpi

function stage(className: string) {
  const s = document.createElement("div");
  s.id = "ciPrint";
  s.className = `pp-export ${className}`;
  s.setAttribute("aria-hidden", "true");
  document.body.appendChild(s);
  return s;
}

function splitBlock(el: HTMLElement): HTMLElement[] | null {
  // Lists and tables may be split between pages; other blocks move whole.
  if (el.matches("ul,ol")) {
    return [...el.children].map((li) => { const c = el.cloneNode(false) as HTMLElement; c.appendChild(li); return c; });
  }
  const table = el.matches("table") ? el : el.querySelector(":scope > table");
  if (table) {
    const rows = [...table.querySelectorAll(":scope > tbody > tr, :scope > tr")];
    if (rows.length < 2) return null;
    const head = table.querySelector(":scope > thead");
    return rows.map((r) => {
      const t = table.cloneNode(false) as HTMLElement;
      if (head) t.appendChild(head.cloneNode(true));
      const tb = document.createElement("tbody"); tb.appendChild(r); t.appendChild(tb);
      return t;
    });
  }
  return null;
}

export async function exportDoc(parts: DocParts, filename: string) {
  const s = stage("pp-doc");
  const pages: HTMLElement[] = [];
  const newPage = () => {
    const p = document.createElement("div");
    p.className = "pp-page";
    p.innerHTML = `${parts.head}<div class="pp-content pp-body"></div>${parts.foot}`;
    s.appendChild(p); pages.push(p);
    return p.querySelector(".pp-content") as HTMLElement;
  };
  const over = (c: HTMLElement) => c.scrollHeight > c.clientHeight + 1;
  const place = (blocks: HTMLElement[], fresh = true) => {
    let c = fresh ? newPage() : (pages[pages.length - 1]!.querySelector(".pp-content") as HTMLElement);
    const queue = [...blocks];
    while (queue.length) {
      const b = queue.shift()!;
      c.appendChild(b);
      if (!over(c)) continue;
      c.removeChild(b);
      const parts2 = splitBlock(b);
      if (parts2 && parts2.length > 1) { queue.unshift(...parts2); continue; }
      // Keep a heading with the block that follows it.
      const last = c.lastElementChild as HTMLElement | null;
      const carry: HTMLElement[] = [];
      if (last && /^H[1-4]$/.test(last.tagName)) { c.removeChild(last); carry.push(last); }
      if (!c.childElementCount && !carry.length) { c.appendChild(b); c = newPage(); continue; } // oversized: place alone
      c = newPage();
      carry.forEach((x) => c.appendChild(x));
      c.appendChild(b);
      if (over(c) && c.childElementCount > 1) { /* still too tall: let it sit on its own page */ }
    }
  };
  const blocksOf = (html: string) => { const t = document.createElement("div"); t.innerHTML = html; return [...t.children] as HTMLElement[]; };

  const coverC = newPage(); coverC.innerHTML = parts.cover; pages[0]!.classList.add("pp-page-cover");
  if (parts.toc) { const c = newPage(); c.innerHTML = parts.toc; }
  place(blocksOf(parts.body));
  if (parts.disclaimer) { const c = newPage(); c.innerHTML = parts.disclaimer; }
  pages.forEach((p, i) => { const n = p.querySelector(".pp-num"); if (n) n.textContent = `${i + 1} / ${pages.length}`; });
  await save(pages, filename, "portrait");
  s.remove();
}

export async function exportDeck(slides: HTMLElement[], filename: string) {
  const s = stage("ci-host pp-deck");
  const pages = slides.map((sl) => { const f = document.createElement("div"); f.className = "dk-frame pp-slide-page"; f.appendChild(sl); s.appendChild(f); return f; });
  await save(pages, filename, "landscape");
  s.remove();
}

async function save(pages: HTMLElement[], filename: string, orientation: "portrait" | "landscape") {
  await document.fonts?.ready;
  const pdf = new jsPDF({ orientation, unit: "pt", format: "a4", compress: true });
  const W = pdf.internal.pageSize.getWidth(), H = pdf.internal.pageSize.getHeight();
  for (let i = 0; i < pages.length; i++) {
    const canvas = await html2canvas(pages[i]!, { scale: 2, backgroundColor: null, useCORS: true, logging: false });
    if (i) pdf.addPage("a4", orientation);
    pdf.addImage(canvas.toDataURL("image/jpeg", 0.92), "JPEG", 0, 0, W, H, undefined, "FAST");
  }
  pdf.save(filename.endsWith(".pdf") ? filename : `${filename}.pdf`);
}

export const PAGE = A4;

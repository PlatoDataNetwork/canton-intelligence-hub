/**
 * Direct PDF export for research papers, white papers and decks.
 * Renders the live (possibly translated) DOM into fixed A4 pages and rasterises
 * each page, so the saved file keeps the reader's language and the page styling.
 */
import { jsPDF } from "jspdf";
import html2canvas from "html2canvas-pro";

export type DocParts = { cover: string; toc: string; body: string; disclaimer: string; head: string; foot: string; frontMatter?: string; theme?: "light" | "dark" };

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
  const s = stage(parts.theme === "dark" ? "pp-doc pp-dark" : "pp-doc");
  const pages: HTMLElement[] = [];
  const newPage = () => {
    const p = document.createElement("div");
    p.className = "pp-page";
    p.innerHTML = `${parts.head}${parts.frontMatter ? '<div class="pp-page-navigation"><a href="#pp-contents-heading">Table of Content ↑</a></div>' : ''}<div class="pp-content pp-body"></div>${parts.foot}`;
    s.appendChild(p); pages.push(p);
    return p.querySelector(".pp-content") as HTMLElement;
  };
  const over = (c: HTMLElement) => c.scrollHeight > c.clientHeight + 1;
  const place = (blocks: HTMLElement[], fresh = true) => {
    let c = fresh ? newPage() : (pages.at(-1)?.querySelector(".pp-content") as HTMLElement ?? newPage());
    const queue = [...blocks];
    while (queue.length) {
      const b = queue.shift();
      if (!b) continue;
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

  const coverC = newPage(); coverC.innerHTML = parts.cover; pages[0]?.classList.add("pp-page-cover");
  pages[0]?.querySelector(".pp-page-navigation")?.remove();
  if (parts.frontMatter) place(blocksOf(parts.frontMatter));
  if (parts.toc) {
    const toc = document.createElement("div"); toc.innerHTML = parts.toc;
    const section = toc.firstElementChild;
    if (section) place([...section.children] as HTMLElement[]);
  }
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
  const destinations = new Map<string, { pageNumber: number; top: number }>();
  pages.forEach((page, index) => {
    const bounds = page.getBoundingClientRect();
    page.querySelectorAll<HTMLElement>("[id]").forEach(el => {
      if (!destinations.has(el.id)) destinations.set(el.id, { pageNumber: index + 1, top: (el.getBoundingClientRect().top - bounds.top) * H / bounds.height });
    });
  });
  for (let i = 0; i < pages.length; i++) {
    const page = pages[i];
    if (!page) continue;
    const canvas = await html2canvas(page, { scale: 2, backgroundColor: null, useCORS: true, logging: false });
    if (i) pdf.addPage("a4", orientation);
    pdf.addImage(canvas.toDataURL("image/jpeg", 0.92), "JPEG", 0, 0, W, H, undefined, "FAST");
    const bounds = page.getBoundingClientRect();
    page.querySelectorAll<HTMLAnchorElement>("a[href]").forEach(link => {
      const href = link.getAttribute("href") ?? "";
      const destination = href.startsWith("#") ? destinations.get(href.slice(1)) : undefined;
      if (!destination && !/^https?:|^mailto:/.test(href)) return;
      for (const rect of link.getClientRects()) {
        pdf.link((rect.left - bounds.left) * W / bounds.width, (rect.top - bounds.top) * H / bounds.height, rect.width * W / bounds.width, rect.height * H / bounds.height, destination ? { ...destination, magFactor: "XYZ" } : { url: href });
      }
    });
  }
  pdf.save(filename.endsWith(".pdf") ? filename : `${filename}.pdf`);
}

export const PAGE = A4;

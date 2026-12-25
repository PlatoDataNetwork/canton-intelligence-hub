/**
 * Direct PDF export for research papers, white papers and decks.
 * Renders the live (possibly translated) DOM into fixed A4 pages and rasterises
 * each page, so the saved file keeps the reader's language and the page styling.
 */
import { jsPDF } from "jspdf";
import html2canvas from "html2canvas-pro";
import { EXPORT_DISCLOSURE } from "./public-api/export-disclosure";

export type DocParts = { cover: string; toc: string; body: string; disclaimer: string; head: string; foot: string; frontMatter?: string; dark?: boolean };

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
  const s = stage(parts.dark ? "pp-doc pp-dark" : "pp-doc");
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

/** Company report: two overview sheets followed by the required full disclosures. */
export async function exportTearsheet(report: HTMLElement, filename: string) {
  const s = stage("ci-host company-pdf-stage");
  s.style.cssText = "position:fixed;left:-10000px;top:0;width:794px;";
  const clone = report.cloneNode(true) as HTMLElement;
  clone.classList.add("company-pdf-stage");
  const computed = getComputedStyle(report);
  for (const token of ["--paper", "--paper-ink", "--paper-muted", "--paper-line", "--paper-soft", "--research-accent", "--research-masthead"]) {
    clone.style.setProperty(token, computed.getPropertyValue(token));
  }
  clone.style.width = "794px";
  s.appendChild(clone);
  const pages = [...clone.querySelectorAll<HTMLElement>(".tear-page")];
  pages.forEach(page => { page.style.width = "794px"; page.style.minHeight = "1123px"; page.style.margin = "0"; });
  const disclosure = document.createElement("section");
  disclosure.className = "tear-page tear-disclosure-page";
  disclosure.style.cssText = "width:794px;min-height:1123px;margin:0;padding:36px;box-sizing:border-box;";
  const title = document.createElement("h3");
  title.textContent = "Research Disclaimer & Important Disclosures";
  disclosure.appendChild(title);
  EXPORT_DISCLOSURE.split("\n\n").forEach(text => {
    const p = document.createElement("p"); p.textContent = text;
    p.style.cssText = "font-size:12px;line-height:1.7;margin:0 0 16px";
    disclosure.appendChild(p);
  });
  const link = document.createElement("a");
  link.href = "https://canton.w3ai.io/disclaimer"; link.textContent = "canton.w3ai.io/disclaimer";
  disclosure.appendChild(link); clone.appendChild(disclosure); pages.push(disclosure);
  // Canonicalise dashboard hash links and relative URLs for portable PDFs.
  clone.querySelectorAll<HTMLAnchorElement>("a[href]").forEach(link => {
    const href = link.getAttribute("href") ?? "";
    if (href.startsWith("#/project/")) link.href = "https://canton.w3ai.io/registry/" + href.slice(10);
    else if (href.startsWith("#/")) link.href = "https://canton.w3ai.io/" + href.slice(2);
    else if (href.startsWith("/")) link.href = new URL(href, "https://canton.w3ai.io").href;
  });
  try { await save(pages, filename, "portrait", true); }
  finally { s.remove(); }
}

async function save(pages: HTMLElement[], filename: string, orientation: "portrait" | "landscape", preserveAspect = false) {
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
    const canvas = await html2canvas(page, { scale: 1.5, backgroundColor: null, useCORS: true, logging: false });
    if (i) pdf.addPage("a4", orientation);
    const bounds = page.getBoundingClientRect();
    const scale = Math.min(W / bounds.width, H / bounds.height);
    const width = preserveAspect ? bounds.width * scale : W;
    const height = preserveAspect ? bounds.height * scale : H;
    const left = (W - width) / 2;
    if (preserveAspect) {
      const match = getComputedStyle(page).backgroundColor.match(/[\d.]+/g);
      if (match && match.length >= 3) pdf.setFillColor(Number(match[0]), Number(match[1]), Number(match[2]));
      pdf.rect(0, 0, W, H, "F");
    }
    pdf.addImage(canvas.toDataURL("image/jpeg", preserveAspect ? 0.75 : 0.55), "JPEG", left, 0, width, height, undefined, "FAST");
    page.querySelectorAll<HTMLAnchorElement>("a[href]").forEach(link => {
      const href = link.getAttribute("href") ?? "";
      const destination = href.startsWith("#") ? destinations.get(href.slice(1)) : undefined;
      if (!destination && !/^https?:|^mailto:/.test(href)) return;
      for (const rect of link.getClientRects()) {
        pdf.link(left + (rect.left - bounds.left) * width / bounds.width, (rect.top - bounds.top) * height / bounds.height, rect.width * width / bounds.width, rect.height * height / bounds.height, destination ? { ...destination, magFactor: "XYZ" } : { url: href });
      }
    });
  }
  pdf.save(filename.endsWith(".pdf") ? filename : `${filename}.pdf`);
}

export const PAGE = A4;

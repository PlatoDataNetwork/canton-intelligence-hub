/**
 * Safe Markdown for AI answers (Agent and project Analyst).
 * Parses into a plain tree; renderers build React elements or escaped HTML.
 * Raw HTML in the source is never interpreted (it renders as text), only http(s)/mailto
 * links become anchors, and unfinished syntax mid-stream degrades to text instead of throwing.
 */
export type Inline =
  | { t: "text"; v: string }
  | { t: "strong" | "em"; c: Inline[] }
  | { t: "code"; v: string }
  | { t: "link"; href: string; c: Inline[] }
  | { t: "cite"; n: number };
export type ListItem = { c: Inline[]; sub: Block[] };
export type Block =
  | { t: "h"; level: number; c: Inline[] }
  | { t: "p"; c: Inline[] }
  | { t: "list"; ordered: boolean; start: number; items: ListItem[] }
  | { t: "quote"; c: Block[] }
  | { t: "code"; lang: string; v: string; open: boolean }
  | { t: "table"; align: ("left" | "right" | "center" | null)[]; head: Inline[][]; rows: Inline[][][] }
  | { t: "hr" };

export function safeHref(href: string): string | null {
  const h = href.trim();
  return /^(https?:\/\/|mailto:)/i.test(h) && !/[\s<>"]/.test(h) ? h : null;
}

const TOKEN = /(`+)([^`]|[^`][\s\S]*?[^`])\1(?!`)|\*\*(?=\S)([\s\S]+?)\*\*|__(?=\S)([\s\S]+?)__|\*(?=[^\s*])([^*]+?)\*|(?<![\w])_(?=\S)([^_]+?)_(?![\w])|\[([^\]\n]+)\]\(([^)\s]+)(?:\s+"[^"]*")?\)|\[(\d{1,3})\]|<(https?:\/\/[^>\s]+)>/g;

export function parseInline(text: string): Inline[] {
  const out: Inline[] = [];
  let last = 0;
  const push = (v: string) => { if (!v) return; const p = out[out.length - 1]; if (p?.t === "text") p.v += v; else out.push({ t: "text", v }); };
  for (const m of text.matchAll(TOKEN)) {
    const i = m.index ?? 0;
    push(text.slice(last, i));
    if (m[2] !== undefined) out.push({ t: "code", v: m[2].trim() || m[2] });
    else if (m[3] !== undefined || m[4] !== undefined) out.push({ t: "strong", c: parseInline((m[3] ?? m[4])!) });
    else if (m[5] !== undefined || m[6] !== undefined) out.push({ t: "em", c: parseInline((m[5] ?? m[6])!) });
    else if (m[7] !== undefined) {
      const href = safeHref(m[8]!);
      if (href) out.push({ t: "link", href, c: parseInline(m[7]) });
      else out.push(...parseInline(m[7]));
    } else if (m[9] !== undefined) out.push({ t: "cite", n: Number(m[9]) });
    else if (m[10] !== undefined) out.push({ t: "link", href: m[10], c: [{ t: "text", v: m[10] }] });
    last = i + m[0].length;
  }
  push(text.slice(last));
  return out;
}

const splitRow = (line: string) => {
  let s = line.trim();
  if (s.startsWith("|")) s = s.slice(1);
  if (s.endsWith("|") && !s.endsWith("\\|")) s = s.slice(0, -1);
  return s.split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, "|"));
};
const SEP = /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/;
const LIST = /^(\s*)([-*+•]|\d{1,9}[.)])\s+(.*)$/;
const indentOf = (s: string) => s.replace(/\t/g, "    ").match(/^ */)![0].length;

export function parse(src: string): Block[] {
  const lines = String(src ?? "").replace(/\r\n?/g, "\n").split("\n");
  return blocks(lines);
}

function blocks(lines: string[]): Block[] {
  const out: Block[] = [];
  let i = 0;
  let para: string[] = [];
  const flush = () => { if (para.length) out.push({ t: "p", c: parseInline(para.join("\n")) }); para = []; };
  while (i < lines.length) {
    const line = lines[i]!;
    const fence = /^\s*(```+|~~~+)\s*([\w+-]*)/.exec(line);
    if (fence) {
      flush();
      const body: string[] = [];
      i++;
      let open = true;
      while (i < lines.length) {
        if (lines[i]!.trim().startsWith(fence[1]!)) { open = false; i++; break; }
        body.push(lines[i]!); i++;
      }
      out.push({ t: "code", lang: fence[2] ?? "", v: body.join("\n"), open });
      continue;
    }
    if (!line.trim()) { flush(); i++; continue; }
    const h = /^\s{0,3}(#{1,6})\s+(.*?)\s*#*\s*$/.exec(line);
    if (h) { flush(); out.push({ t: "h", level: h[1]!.length, c: parseInline(h[2]!) }); i++; continue; }
    if (/^\s{0,3}([-*_])(\s*\1){2,}\s*$/.test(line)) { flush(); out.push({ t: "hr" }); i++; continue; }
    if (/^\s{0,3}>/.test(line)) {
      flush();
      const q: string[] = [];
      while (i < lines.length && /^\s{0,3}>/.test(lines[i]!)) { q.push(lines[i]!.replace(/^\s{0,3}>\s?/, "")); i++; }
      out.push({ t: "quote", c: blocks(q) });
      continue;
    }
    if (line.includes("|") && i + 1 < lines.length && SEP.test(lines[i + 1]!)) {
      flush();
      const head = splitRow(line);
      const align = splitRow(lines[i + 1]!).map((c) => (c.startsWith(":") && c.endsWith(":") ? "center" : c.endsWith(":") ? "right" : c.startsWith(":") ? "left" : null));
      i += 2;
      const rows: Inline[][][] = [];
      while (i < lines.length && lines[i]!.includes("|") && lines[i]!.trim()) {
        const cells = splitRow(lines[i]!);
        rows.push(head.map((_, k) => parseInline(cells[k] ?? "")));
        i++;
      }
      out.push({ t: "table", align: head.map((_, k) => align[k] ?? null), head: head.map((c) => parseInline(c)), rows });
      continue;
    }
    const li = LIST.exec(line);
    if (li) {
      flush();
      const base = indentOf(li[1]!);
      const ordered = /\d/.test(li[2]!);
      const list: Block & { t: "list" } = { t: "list", ordered, start: ordered ? parseInt(li[2]!, 10) : 1, items: [] };
      while (i < lines.length) {
        const m = LIST.exec(lines[i]!);
        if (!m || indentOf(m[1]!) !== base || /\d/.test(m[2]!) !== ordered) break;
        const text = [m[3]!];
        const child: string[] = [];
        i++;
        while (i < lines.length) {
          const l = lines[i]!;
          if (!l.trim()) {
            const nx = lines[i + 1];
            if (nx !== undefined && indentOf(nx) > base && nx.trim()) { child.push(""); i++; continue; }
            break;
          }
          const ind = indentOf(l);
          if (ind > base) { child.push(l); i++; continue; }
          if (!LIST.test(l) && !child.length && !/^\s*(#|>|```)/.test(l)) { text.push(l.trim()); i++; continue; }
          break;
        }
        const minInd = Math.min(...child.filter((c) => c.trim()).map(indentOf), Infinity);
        list.items.push({ c: parseInline(text.join(" ")), sub: child.length ? blocks(child.map((c) => c.replace(/\t/g, "    ").slice(Number.isFinite(minInd) ? minInd : 0))) : [] });
        while (i < lines.length && !lines[i]!.trim() && LIST.test(lines[i + 1] ?? "") && indentOf(LIST.exec(lines[i + 1]!)![1]!) === base) i++;
      }
      out.push(list);
      continue;
    }
    para.push(line.trim());
    i++;
  }
  flush();
  return out;
}

/** Smallest heading level used, so an answer's top heading maps to the renderer's base level. */
export function topLevel(list: Block[]): number {
  let m = 6;
  const walk = (l: Block[]) => l.forEach((b) => { if (b.t === "h") m = Math.min(m, b.level); else if (b.t === "quote") walk(b.c); else if (b.t === "list") b.items.forEach((i) => walk(i.sub)); });
  walk(list);
  return m;
}
/** Maps a Markdown heading level onto h{base}..h6, keeping relative depth. */
export const headingTag = (level: number, top: number, base: number) => Math.min(6, base + Math.max(0, level - top));

/* ---------- escaped HTML renderer (legacy Analyst view) ---------- */
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
export type CiteSource = { url: string; title?: string };
export type HtmlOptions = { sources?: CiteSource[]; citeClass?: string; headingBase?: number };

function inlineHtml(c: Inline[], o: HtmlOptions): string {
  return c.map((n) => {
    switch (n.t) {
      case "text": return esc(n.v).replace(/\n/g, "<br>");
      case "strong": return `<strong>${inlineHtml(n.c, o)}</strong>`;
      case "em": return `<em>${inlineHtml(n.c, o)}</em>`;
      case "code": return `<code>${esc(n.v)}</code>`;
      case "link": return `<a href="${esc(n.href)}" target="_blank" rel="nofollow noopener noreferrer">${inlineHtml(n.c, o)}</a>`;
      case "cite": {
        const s = o.sources?.[n.n - 1];
        const href = s && safeHref(s.url);
        return href ? `<a class="${esc(o.citeClass ?? "md-cite")}" data-i="${n.n - 1}" href="${esc(href)}" target="_blank" rel="nofollow noopener noreferrer" aria-label="Source ${n.n}${s.title ? ": " + esc(s.title) : ""}">[${n.n}]</a>` : `[${n.n}]`;
      }
    }
  }).join("");
}

export function toHtml(src: string, o: HtmlOptions = {}): string {
  const base = o.headingBase ?? 3;
  let top = 1;
  const b = (list: Block[]): string => list.map((x) => {
    switch (x.t) {
      case "h": { const l = headingTag(x.level, top, base); return `<h${l}>${inlineHtml(x.c, o)}</h${l}>`; }
      case "p": return `<p>${inlineHtml(x.c, o)}</p>`;
      case "hr": return "<hr>";
      case "quote": return `<blockquote>${b(x.c)}</blockquote>`;
      case "code": return `<pre class="md-pre"${x.lang ? ` data-lang="${esc(x.lang)}"` : ""}><code>${esc(x.v)}</code></pre>`;
      case "list": {
        const tag = x.ordered ? "ol" : "ul";
        return `<${tag}${x.ordered && x.start !== 1 ? ` start="${x.start}"` : ""}>${x.items.map((it) => `<li>${inlineHtml(it.c, o)}${b(it.sub)}</li>`).join("")}</${tag}>`;
      }
      case "table": {
        const al = (k: number) => (x.align[k] ? ` style="text-align:${x.align[k]}"` : "");
        return `<div class="md-table" role="region" aria-label="Table" tabindex="0"><table><thead><tr>${x.head.map((h, k) => `<th scope="col"${al(k)}>${inlineHtml(h, o)}</th>`).join("")}</tr></thead><tbody>${x.rows.map((r) => `<tr>${r.map((c, k) => `<td${al(k)}>${inlineHtml(c, o)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
      }
    }
  }).join("");
  try { const tree = parse(src); top = topLevel(tree); return b(tree); } catch { return `<p>${esc(String(src ?? "")).replace(/\n/g, "<br>")}</p>`; }
}

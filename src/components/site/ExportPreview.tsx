import { useMemo } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

// Renders the live export preview styled for its format: Markdown as a document, CSV as a table,
// JSON and RSS pretty-printed with syntax colours. The download itself stays the raw file.
const MAX = 200_000;

function parseCsv(text: string): string[][] {
  const out: string[][] = []; let row: string[] = [], cell = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"') q = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; row.push(cell); out.push(row); row = []; cell = ""; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell); out.push(row); }
  return out;
}

function prettyXml(xml: string): string {
  let depth = 0;
  return xml.replace(/>\s*</g, ">\n<").split("\n").map((line) => {
    const t = line.trim();
    if (/^<\//.test(t)) depth = Math.max(0, depth - 1);
    const s = "  ".repeat(depth) + t;
    if (/^<[^!?/][^>]*[^/]>$/.test(t) && !/<\/[^>]+>$/.test(t)) depth++;
    return s;
  }).join("\n");
}

function JsonView({ text }: { text: string }) {
  const pretty = useMemo(() => { try { return JSON.stringify(JSON.parse(text), null, 2); } catch { return text; } }, [text]);
  const parts = useMemo(() => {
    const re = /("(?:\\.|[^"\\])*")(\s*:)?|\b(true|false|null)\b|(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)/g;
    const nodes: React.ReactNode[] = []; let last = 0, m: RegExpExecArray | null, k = 0;
    const src = pretty.slice(0, MAX);
    while ((m = re.exec(src))) {
      if (m.index > last) nodes.push(src.slice(last, m.index));
      if (m[1]) nodes.push(<span key={k++} className={m[2] ? "xp-key" : "xp-str"}>{m[1]}</span>, m[2] ?? "");
      else if (m[3]) nodes.push(<span key={k++} className="xp-lit">{m[3]}</span>);
      else nodes.push(<span key={k++} className="xp-num">{m[4]}</span>);
      last = re.lastIndex;
    }
    nodes.push(src.slice(last));
    return nodes;
  }, [pretty]);
  return <pre className="xp-code">{parts}</pre>;
}

function XmlView({ text }: { text: string }) {
  const nodes = useMemo(() => {
    const src = prettyXml(text).slice(0, MAX);
    const re = /(<!\[CDATA\[[\s\S]*?\]\]>)|(<\/?)([\w:.-]+)((?:\s+[\w:.-]+="[^"]*")*)(\s*\/?>)|(<\?[\s\S]*?\?>)/g;
    const out: React.ReactNode[] = []; let last = 0, m: RegExpExecArray | null, k = 0;
    while ((m = re.exec(src))) {
      if (m.index > last) out.push(src.slice(last, m.index));
      if (m[1] || m[6]) out.push(<span key={k++} className="xp-dim">{m[1] ?? m[6]}</span>);
      else {
        const attrs = (m[4] ?? "").split(/(\s+[\w:.-]+=)("[^"]*")/).map((a, i) => /^"/.test(a) ? <span key={i} className="xp-str">{a}</span> : <span key={i} className="xp-attr">{a}</span>);
        out.push(<span key={k++}><span className="xp-dim">{m[2]}</span><span className="xp-key">{m[3]}</span>{attrs}<span className="xp-dim">{m[5]}</span></span>);
      }
      last = re.lastIndex;
    }
    out.push(src.slice(last));
    return out;
  }, [text]);
  return <pre className="xp-code">{nodes}</pre>;
}

function CsvView({ text }: { text: string }) {
  const rows = useMemo(() => parseCsv(text.slice(0, MAX)).filter((r) => r.some(Boolean)), [text]);
  const [head, ...body] = rows;
  if (!head) return null;
  return <div className="xp-table-wrap"><table className="xp-table"><thead><tr>{head.map((h, i) => <th key={i}>{h}</th>)}</tr></thead>
    <tbody>{body.map((r, i) => <tr key={i}>{head.map((_, j) => <td key={j}>{/^https?:\/\//.test(r[j] ?? "") ? <a href={r[j]} target="_blank" rel="noreferrer">{r[j]}</a> : r[j]}</td>)}</tr>)}</tbody></table></div>;
}

export function ExportPreview({ body, format }: { body: string; format: string }) {
  return <div className="xp">
    {format === "md" ? <article className="xp-md"><ReactMarkdown remarkPlugins={[remarkGfm]}>{body.slice(0, MAX)}</ReactMarkdown></article>
      : format === "csv" ? <CsvView text={body} />
      : format === "rss" ? <XmlView text={body} />
      : <JsonView text={body} />}
    {body.length > MAX && <p className="xp-more">Preview shortened; the download includes the full file.</p>}
  </div>;
}

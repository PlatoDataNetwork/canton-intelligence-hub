import type { ReactNode } from "react";
import { headingTag, parse, safeHref, topLevel, type Block, type Inline } from "@/lib/markdown";

// Agent answers: rendered from the shared safe Markdown tree as React elements (never raw HTML).
// `[n]` citations link to the matching source; headings start at h3 under the turn header.

type Src = { title: string; url: string };

function inl(c: Inline[], s: Src[] | undefined, key: string): ReactNode[] {
  return c.map((n, i) => {
    const k = `${key}.${i}`;
    switch (n.t) {
      case "text": return n.v;
      case "strong": return <strong key={k}>{inl(n.c, s, k)}</strong>;
      case "em": return <em key={k}>{inl(n.c, s, k)}</em>;
      case "code": return <code key={k}>{n.v}</code>;
      case "link": return <a key={k} href={n.href} target="_blank" rel="nofollow noopener noreferrer">{inl(n.c, s, k)}</a>;
      case "cite": {
        const src = s?.[n.n - 1];
        const href = src && safeHref(src.url);
        return href ? (
          <a key={k} className="md-cite" href={href} target="_blank" rel="nofollow noopener noreferrer" aria-label={`Source ${n.n}: ${src.title}`}>{n.n}</a>
        ) : `[${n.n}]`;
      }
    }
  });
}

function blocks(list: Block[], s: Src[] | undefined, key: string, top = 1): ReactNode[] {
  return list.map((b, i) => {
    const k = `${key}-${i}`;
    switch (b.t) {
      case "h": {
        const H = `h${headingTag(b.level, top, 3)}` as "h3" | "h4" | "h5" | "h6";
        return <H key={k}>{inl(b.c, s, k)}</H>;
      }
      case "p": return <p key={k}>{inl(b.c, s, k)}</p>;
      case "hr": return <hr key={k} />;
      case "quote": return <blockquote key={k}>{blocks(b.c, s, k, top)}</blockquote>;
      case "code": return <pre key={k} className="md-pre" data-lang={b.lang || undefined}><code>{b.v}</code></pre>;
      case "list": {
        const items = b.items.map((it, j) => <li key={j}>{inl(it.c, s, `${k}.${j}`)}{blocks(it.sub, s, `${k}.${j}`, top)}</li>);
        return b.ordered ? <ol key={k} start={b.start !== 1 ? b.start : undefined}>{items}</ol> : <ul key={k}>{items}</ul>;
      }
      case "table":
        return (
          <div key={k} className="md-table" role="region" aria-label="Table" tabIndex={0}>
            <table>
              <thead><tr>{b.head.map((h, j) => <th key={j} scope="col" style={b.align[j] ? { textAlign: b.align[j]! } : undefined}>{inl(h, s, `${k}h${j}`)}</th>)}</tr></thead>
              <tbody>{b.rows.map((r, ri) => <tr key={ri}>{r.map((c, j) => <td key={j} style={b.align[j] ? { textAlign: b.align[j]! } : undefined}>{inl(c, s, `${k}r${ri}c${j}`)}</td>)}</tr>)}</tbody>
            </table>
          </div>
        );
    }
  });
}

export function Markdown({ text, sources }: { text: string; sources?: Src[] | undefined }) {
  let tree: Block[];
  try { tree = parse(text); } catch { return <p>{text}</p>; }
  return <div className="md">{blocks(tree, sources, "b", topLevel(tree))}</div>;
}

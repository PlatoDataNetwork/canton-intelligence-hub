import type { ReactNode } from "react";

import "./chat-shared.css";

// A small markdown reader for the agent's answers: headings, bullets, numbered lists, tables, paragraphs, **bold**,
// *italic*, `code` and [links](https://…). It builds React elements (never raw HTML), and only http(s) links become anchors.

const INLINE = /\*\*([^*]+)\*\*|`([^`]+)`|\[([^\]]+)\]\(([^)\s]+)\)|\*([^*\s](?:[^*]*[^*\s])?)\*(?![\w*])/g;

const ROW = /^\s*\|.*\S/;
const RULE = /^\s*\|(?:\s*:?-+:?\s*\|)*\s*:?-+:?\s*\|?\s*$/;

/** The cells of a table row such as "| a | b |"; "\|" is a literal bar. */
function cells(row: string): string[] {
  const bar = "\u0000";
  return row
    .trim()
    .replace(/\\\|/g, bar)
    .replace(/^\||\|$/g, "")
    .split("|")
    .map((c) => c.split(bar).join("|").trim());
}

function inline(text: string, key = ""): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  let n = 0;
  for (const m of text.matchAll(INLINE)) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const k = `${key}-${n++}`;
    if (m[1] !== undefined) out.push(<strong key={k}>{inline(m[1], k)}</strong>);
    else if (m[2] !== undefined) out.push(<code key={k}>{m[2]}</code>);
    else if (m[3] !== undefined && m[4] !== undefined)
      out.push(
        /^https?:\/\//.test(m[4]) ? (
          <a key={k} href={m[4]} target="_blank" rel="nofollow noopener noreferrer">
            {m[3]}
          </a>
        ) : (
          m[3]
        ),
      );
    else if (m[5] !== undefined) out.push(<em key={k}>{inline(m[5], k)}</em>);
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

export function Markdown({ text }: { text: string }) {
  const blocks: ReactNode[] = [];
  let list: { ordered: boolean; items: string[] } | null = null;
  let para: string[] = [];
  const flushPara = () => {
    if (para.length)
      blocks.push(<p key={blocks.length}>{inline(para.join(" "), `p${blocks.length}`)}</p>);
    para = [];
  };
  const flushList = () => {
    if (!list) return;
    const items = list.items.map((it, i) => (
      <li key={i}>{inline(it, `l${blocks.length}-${i}`)}</li>
    ));
    blocks.push(
      list.ordered ? <ol key={blocks.length}>{items}</ol> : <ul key={blocks.length}>{items}</ul>,
    );
    list = null;
  };
  const table = (rows: string[]) => {
    const [head, , ...body] = rows;
    const cols = cells(head!);
    const n = blocks.length;
    blocks.push(
      <div className="owa-table" key={n}>
        <table>
          <thead>
            <tr>{cols.map((c, i) => <th key={i} scope="col">{inline(c, `t${n}-h${i}`)}</th>)}</tr>
          </thead>
          <tbody>
            {body.map((row, y) => {
              const tds = cells(row);
              return <tr key={y}>{cols.map((_, i) => <td key={i}>{inline(tds[i] ?? "", `t${n}-${y}-${i}`)}</td>)}</tr>;
            })}
          </tbody>
        </table>
      </div>,
    );
  };
  const lines = text.split("\n");
  for (let at = 0; at < lines.length; at++) {
    const raw = lines[at]!;
    if (ROW.test(raw) && RULE.test(lines[at + 1] ?? "")) {
      flushPara();
      flushList();
      let end = at + 2;
      while (end < lines.length && ROW.test(lines[end]!)) end++;
      table(lines.slice(at, end));
      at = end - 1;
      continue;
    }
    const line = raw.trimEnd();
    const bullet = /^\s*[-*•]\s+(.*)$/.exec(line);
    const num = /^\s*\d+[.)]\s+(.*)$/.exec(line);
    const head = /^(#{1,4})\s+(.*)$/.exec(line);
    if (bullet || num) {
      flushPara();
      const ordered = !!num;
      if (list && list.ordered !== ordered) flushList();
      list ??= { ordered, items: [] };
      list.items.push((bullet ?? num)![1]!);
    } else if (head) {
      flushPara();
      flushList();
      blocks.push(<h4 key={blocks.length}>{inline(head[2]!, `h${blocks.length}`)}</h4>);
    } else if (!line.trim()) {
      flushPara();
      flushList();
    } else if (list && /^\s{2,}\S/.test(raw)) {
      list.items[list.items.length - 1] += ` ${line.trim()}`;
    } else {
      flushList();
      para.push(line.trim());
    }
  }
  flushPara();
  flushList();
  return <>{blocks}</>;
}

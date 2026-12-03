/** Converts live (possibly translated) page DOM into Markdown, so downloads follow the reader's language. */
function inline(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) return (node.textContent ?? '').replace(/\s+/g, ' ');
  if (!(node instanceof HTMLElement)) return '';
  if (node.matches('script,style,svg,button,.wp-toc-back,[data-power25]')) return '';
  const inner = Array.from(node.childNodes).map(inline).join('');
  const tag = node.tagName.toLowerCase();
  if (tag === 'strong' || tag === 'b') return inner.trim() ? `**${inner.trim()}**` : '';
  if (tag === 'em' || tag === 'i') return inner.trim() ? `*${inner.trim()}*` : '';
  if (tag === 'br') return '\n';
  if (tag === 'a') { const href = node.getAttribute('href') ?? ''; return /^https?:/.test(href) && inner.trim() ? `[${inner.trim()}](${href})` : inner; }
  return inner;
}
function block(el: Element, out: string[]) {
  if (!(el instanceof HTMLElement) || el.matches('script,style,button,.wp-actions,[data-document-actions],.wp-toc,[data-power25]')) return;
  const tag = el.tagName.toLowerCase();
  const text = () => inline(el).trim();
  if (/^h[1-6]$/.test(tag)) { const t = text().replace(/\s*\n\s*/g, " "); if (t) out.push(`${"#".repeat(Number(tag[1]))} ${t}`, ''); return; }
  if (tag === 'p' || tag === 'blockquote' || tag === 'figcaption') { const t = text(); if (t) out.push(tag === 'blockquote' ? `> ${t}` : t, ''); return; }
  if (tag === 'ul' || tag === 'ol') { Array.from(el.children).forEach((li, i) => { const t = inline(li).trim(); if (t) out.push(`${tag === 'ol' ? `${i + 1}.` : '-'} ${t}`); }); out.push(''); return; }
  if (tag === 'table') {
    const rows = Array.from(el.querySelectorAll('tr')).map(r => Array.from(r.children).map(c => inline(c).trim().replace(/\|/g, '\\|')));
    if (rows[0]) { out.push(`| ${rows[0].join(' | ')} |`, `|${rows[0].map(() => ' --- ').join('|')}|`, ...rows.slice(1).map(r => `| ${r.join(' | ')} |`), ''); }
    return;
  }
  if (tag === 'pre') { out.push('```', el.textContent ?? '', '```', ''); return; }
  if (el.children.length === 0) { const t = text(); if (t) out.push(t, ''); return; }
  Array.from(el.children).forEach(c => block(c, out));
}
export function domToMarkdown(roots: (Element | null | undefined)[]): string {
  const out: string[] = [];
  roots.forEach(r => { if (r) block(r, out); });
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
}
export function downloadMarkdown(markdown: string, filename: string) {
  const url = URL.createObjectURL(new Blob([markdown], { type: 'text/markdown;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

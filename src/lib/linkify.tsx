// Shared story linkify: bare web addresses and markdown links become clickable anchors.
// Used by the dashboard Intelligence reader; kept here so the helper has one home.
import type { ReactNode } from "react";

export function inline(s: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /\[([^\]]+)\]\((https?:[^)\s]+)\)|\*\*([^*]+)\*\*|(https?:\/\/[^\s<]+|www\.[^\s<]+)/g;
  let last = 0, m: RegExpExecArray | null, k = 0;
  while ((m = re.exec(s))) {
    if (m.index > last) out.push(s.slice(last, m.index));
    if (m[1]) out.push(<a key={k++} href={m[2]} target="_blank" rel="noopener noreferrer">{m[1]}</a>);
    else if (m[3]) out.push(<strong key={k++}>{m[3]}</strong>);
    else {
      const raw = m[4] ?? "";
      const trail = raw.match(/[.,;:!?)\]]+$/)?.[0] ?? "";
      const url = raw.slice(0, raw.length - trail.length);
      out.push(<a key={k++} href={url.startsWith("www.") ? `https://${url}` : url} target="_blank" rel="noopener noreferrer">{url}</a>);
      if (trail) out.push(trail);
    }
    last = re.lastIndex;
  }
  out.push(s.slice(last));
  return out;
}

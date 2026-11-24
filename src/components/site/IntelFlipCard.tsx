import { ArrowRight, Globe, Radio } from "lucide-react";

type Item = { id: string; url: string; title: string; description: string | null; host: string | null; source_type: string; published_at: string | null; fetched_at: string | null };

/** Signal Details card for the Intelligence grid: signal data plus a link to the signal page (no flip). */
export function IntelFlipCard({ i, kind, when, href }: { i: Item; kind: string; when: string; href: string; onExpand?: () => void }) {
  const host = i.host || "canton.w3ai.io";
  return (
    <article className="ifc ifc-face ifc-back">
      <div className="ifc-head"><div className="ifc-co"><span className="ifc-eyebrow">Signal Details</span><b>{host.replace(/^www\./, "")}</b></div></div>
      <div className="ifc-prize"><Radio size={20} /><div><b>{kind} signal</b></div></div>
      <dl className="ifc-dl">
        <div><dt>Signal Source</dt><dd>{kind}</dd></div>
        <div><dt>Publisher</dt><dd>{host}</dd></div>
        <div><dt>Published</dt><dd>{when || "—"}</dd></div>
        <div><dt>Resource</dt><dd>{i.url ? <a href={i.url} target="_blank" rel="noopener noreferrer"><Globe size={12} /> Source page</a> : "—"}</dd></div>
      </dl>
      <a href={href} className="ifc-cta">Open Signal Page <ArrowRight size={17} /></a>
    </article>
  );
}

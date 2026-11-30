import { useEffect, useRef, useState } from "react";
import { BookOpen, Github, Globe, Linkedin, MessageCircle, RotateCw, Send, Twitter, X } from "lucide-react";
import type { Focus } from "./useAgent";
import { ResponsiveImage } from '@/components/ResponsiveImage';

// The interactive company card pinned at the top of a project-focused Agent chat. Front: who they are + Explore Project.
// Back: every official link and social icon from the registry. Sticky at the top of the chat log. Flips on demand (button, click or Enter).

const ICON: Record<string, typeof Globe> = { website: Globe, github: Github, x: Twitter, linkedin: Linkedin, docs: BookOpen, discord: MessageCircle, telegram: Send };
const LABEL: Record<string, string> = { website: "Website", github: "GitHub", x: "X / Twitter", linkedin: "LinkedIn", docs: "Docs", discord: "Discord", telegram: "Telegram" };
const host = (u: string) => u.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");

export function ProjectCard({ focus, onClose }: { focus: Focus; onClose: () => void }) {
  const [flipped, setFlipped] = useState(false);
  const links = [...(focus.website ? [{ type: "website", url: focus.website }] : []), ...(focus.links ?? [])]
    .filter((l, i, a) => a.findIndex((x) => x.url === l.url) === i);
  const socials = links.filter((l) => !["website", "docs"].includes(l.type));
  const flip = () => setFlipped((f) => !f);
  // The full card scrolls away with the chat; once it is out of view a slim bar sticks to the top instead.
  const ref = useRef<HTMLDivElement>(null);
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setHidden(!!e && !e.isIntersecting), { root: el.closest(".owa-log"), threshold: 0 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const toTop = () => ref.current?.closest(".owa-log")?.scrollTo({ top: 0, behavior: "smooth" });

  return (
    <>
    <div className={`owa-card-mini${hidden ? " on" : ""}`} aria-hidden={!hidden}>
      <button type="button" onClick={toTop} tabIndex={hidden ? 0 : -1} title="Show project card">
        {focus.logo ? <ResponsiveImage src={focus.logo} alt="" width={22} height={22} loading="eager" /> : <span className="owa-card-ph">{focus.name[0]}</span>}
        <b>{focus.name}</b>
      </button>
      <a href={`/registry/${encodeURIComponent(focus.id)}`} target="_blank" rel="noopener noreferrer" tabIndex={hidden ? 0 : -1}>Explore →</a>
    </div>
    <div ref={ref} className={`owa-card${flipped ? " flipped" : ""}`}>
      <div className="owa-card-inner">
        <div className="owa-card-face owa-card-front" aria-hidden={flipped}>
          <div className="owa-card-head">
            {focus.logo ? <ResponsiveImage src={focus.logo} alt="" width={44} height={44} loading="eager" /> : <span className="owa-card-ph">{focus.name[0]}</span>}
            <div>
              <b>{focus.name}</b>
              <small>{[focus.category, focus.stage].filter(Boolean).join(" · ") || "Canton ecosystem"}</small>
            </div>
          </div>
          <p className="owa-card-sum">{focus.summary || "No registry summary yet — ask the Agent below."}</p>
          <a className="owa-card-explore" href={`/registry/${encodeURIComponent(focus.id)}`} target="_blank" rel="noopener noreferrer" tabIndex={flipped ? -1 : 0}>Explore Project →</a>
        </div>
        <div className="owa-card-face owa-card-back" aria-hidden={!flipped}>
          <b>All links</b>
          {links.length ? (
            <ul>
              {links.map((l) => { const I = ICON[l.type] ?? Globe; return <li key={l.url}><I size={13} /><span>{LABEL[l.type] ?? l.type}</span><a href={l.url} target="_blank" rel="noopener noreferrer" tabIndex={flipped ? 0 : -1}>{host(l.url)}</a></li>; })}
            </ul>
          ) : <p className="owa-dim">No links in the registry yet.</p>}
          {socials.length > 0 && <div className="owa-card-social">
            {socials.map((l) => { const I = ICON[l.type] ?? Globe; return <a key={l.url} href={l.url} target="_blank" rel="noopener noreferrer" tabIndex={flipped ? 0 : -1} aria-label={LABEL[l.type] ?? l.type} title={LABEL[l.type] ?? l.type}><I size={14} /></a>; })}
          </div>}
        </div>
      </div>
      <div className="owa-card-tools">
        <button type="button" className="owa-card-flip" onClick={flip} aria-pressed={flipped} aria-label={flipped ? "Flip back to summary" : "Flip to links and socials"} title={flipped ? "Summary" : "Links & socials"}><RotateCw size={13} /></button>
        <button type="button" onClick={onClose} aria-label="Stop focusing on this project"><X size={12} /></button>
      </div>
    </div>
    </>
  );
}

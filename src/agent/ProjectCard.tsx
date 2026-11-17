import { useState } from "react";
import { BookOpen, Github, Globe, Linkedin, MessageCircle, RotateCw, Send, Twitter, X } from "lucide-react";
import type { Focus } from "./useAgent";

// The interactive company card pinned at the top of a project-focused Agent chat. Front: who they are.
// Back: every official link from the registry. Flips on demand (button, click or Enter).

const ICON: Record<string, typeof Globe> = { website: Globe, github: Github, x: Twitter, linkedin: Linkedin, docs: BookOpen, discord: MessageCircle, telegram: Send };
const LABEL: Record<string, string> = { website: "Website", github: "GitHub", x: "X / Twitter", linkedin: "LinkedIn", docs: "Docs", discord: "Discord", telegram: "Telegram" };
const host = (u: string) => u.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");

export function ProjectCard({ focus, onClose }: { focus: Focus; onClose: () => void }) {
  const [flipped, setFlipped] = useState(false);
  const links = [...(focus.website ? [{ type: "website", url: focus.website }] : []), ...(focus.links ?? [])]
    .filter((l, i, a) => a.findIndex((x) => x.url === l.url) === i);
  const gh = links.find((l) => l.type === "github");
  const socials = links.filter((l) => !["website", "github", "docs"].includes(l.type));
  const flip = () => setFlipped((f) => !f);

  return (
    <div className={`owa-card${flipped ? " flipped" : ""}`}>
      <div className="owa-card-inner">
        <div className="owa-card-face owa-card-front" aria-hidden={flipped}>
          <div className="owa-card-head">
            {focus.logo ? <img src={focus.logo} alt="" /> : <span className="owa-card-ph">{focus.name[0]}</span>}
            <div>
              <b>{focus.name}</b>
              <small>{[focus.category, focus.stage].filter(Boolean).join(" · ") || "Canton ecosystem"}</small>
            </div>
          </div>
          <p className="owa-card-sum">{focus.summary || "No registry summary yet — ask the Agent below."}</p>
          <div className="owa-card-quick">
            {focus.website && <a href={focus.website} target="_blank" rel="noopener noreferrer"><Globe size={13} />{host(focus.website)}</a>}
            {gh ? <a href={gh.url} target="_blank" rel="noopener noreferrer"><Github size={13} />GitHub{focus.git ? ` · ${focus.git} repos` : ""}</a> : <span className="owa-dim"><Github size={13} />No GitHub</span>}
          </div>
          <div className="owa-card-social">
            {socials.map((l) => { const I = ICON[l.type] ?? Globe; return <a key={l.url} href={l.url} target="_blank" rel="noopener noreferrer" aria-label={LABEL[l.type] ?? l.type} title={LABEL[l.type] ?? l.type}><I size={14} /></a>; })}
          </div>
        </div>
        <div className="owa-card-face owa-card-back" aria-hidden={!flipped}>
          <b>All links</b>
          {links.length ? (
            <ul>
              {links.map((l) => { const I = ICON[l.type] ?? Globe; return <li key={l.url}><I size={13} /><span>{LABEL[l.type] ?? l.type}</span><a href={l.url} target="_blank" rel="noopener noreferrer" tabIndex={flipped ? 0 : -1}>{host(l.url)}</a></li>; })}
            </ul>
          ) : <p className="owa-dim">No links in the registry yet.</p>}
        </div>
      </div>
      <div className="owa-card-tools">
        <button type="button" onClick={flip} aria-pressed={flipped}><RotateCw size={12} />{flipped ? "Summary" : "Links"}</button>
        <button type="button" onClick={onClose} aria-label="Stop focusing on this project"><X size={12} /></button>
      </div>
    </div>
  );
}

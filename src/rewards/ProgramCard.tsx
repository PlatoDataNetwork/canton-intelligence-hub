import { Link } from "@tanstack/react-router";
import { Bookmark } from "lucide-react";
import type { Program } from "./programs";
export function ProgramCard({ p, saved, onToggle }: { p: Program; saved: boolean; onToggle: () => void }) {
  return (
    <article className="rw-card">
      <div className="rw-row"><span className="rw-tag">{p.category}</span>
        <button className={`rw-bm${saved ? " on" : ""}`} aria-label={saved ? "Remove bookmark" : "Bookmark program"} onClick={onToggle}><Bookmark size={18} fill={saved ? "currentColor" : "none"} /></button></div>
      <div style={{ fontSize: 13, opacity: .7 }}>{p.project}</div>
      <h3>{p.title}</h3>
      <p>{p.summary}</p>
      <div className="rw-row"><span>{p.reward}</span><span>● {p.status}{p.deadline ? ` · ends ${p.deadline}` : ""}</span></div>
      <div className="rw-row"><span>Operated by {p.operator}</span></div>
      <Link to="/rewards/$programId" params={{ programId: p.id }} className="rw-btn">View Program</Link>
    </article>
  );
}

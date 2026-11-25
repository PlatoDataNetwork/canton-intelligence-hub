import { Star } from "lucide-react";
import { cipxScore, type ScoreInput } from "@/lib/cipx-score";

/** Reuses the card's impact model; this is not the CIPX market index level. */
export function IntelScoreDetails({ item }: { item: ScoreInput }) {
  const score = cipxScore(item);
  return <aside className="intel-score-details" aria-label="CIPX score details">
    <h3>CIPX Score</h3>
    <div className="intel-score-total"><b>CIPX</b><b>{score.total}/100</b>{score.star && <Star className="ifc-star" size={20} aria-label="Top signal" />}</div>
    <ul>{score.parts.map((part) => <li key={part.key}>
      <div><b>{part.label}</b><span>{part.points}/{part.max}</span></div>
      <progress value={part.points} max={part.max} aria-label={part.label} />
      <p>{part.why}</p>
    </li>)}</ul>
  </aside>;
}
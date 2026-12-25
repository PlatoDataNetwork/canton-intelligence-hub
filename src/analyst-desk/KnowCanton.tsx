import { useEffect, useRef, useState } from "react";
import { nextRound, type Card, type Round } from "./know-canton";

const BEST = "canton-know-best";
const readBest = () => { try { return Number(localStorage.getItem(BEST)) || 0; } catch { return 0; } };

export function KnowCanton({ cards, failed, onAsk, busy }: { cards: Card[]; failed: boolean; onAsk: (q: string) => void; busy: boolean }) {
  const [round, setRound] = useState<Round | null>(null);
  const [chosen, setChosen] = useState<string | null>(null);
  const [streak, setStreak] = useState(0);
  const [best, setBest] = useState(readBest);
  const seen = useRef(new Set<string>());

  const deal = () => {
    let r = nextRound(cards, seen.current);
    if (!r) { seen.current.clear(); r = nextRound(cards, seen.current); }
    if (r) for (const o of r.kind === "more" ? r.options : r.options.filter((x) => x.id === r!.answer)) seen.current.add(o.id);
    setChosen(null);
    setRound(r);
  };
  useEffect(() => { if (cards.length && !round) deal(); /* first hand only */ // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cards]);

  if (failed) return <p className="dsk-quiet">The company list did not load, so there is no game right now. Reload the page to try again.</p>;
  if (!round) return <p className="dsk-quiet">Dealing the first question.</p>;

  const answer = (id: string) => {
    if (chosen) return;
    setChosen(id);
    const next = id === round.answer ? streak + 1 : 0;
    setStreak(next);
    if (next > best) {
      setBest(next);
      try { localStorage.setItem(BEST, String(next)); } catch { /* private mode: the best score is not kept */ }
    }
  };
  const winner = round.options.find((o) => o.id === round.answer)!;
  return (
    <div className="dsk-game">
      <div className="dsk-score"><span>Streak <b>{streak}</b></span><span>Best <b>{best}</b></span></div>
      <h3>{round.ask}</h3>
      {round.kind === "who" && <blockquote>{round.clue}</blockquote>}
      <div className={`dsk-options ${round.kind}`}>
        {round.options.map((o) => (
          <button key={o.id} type="button" onClick={() => answer(o.id)} disabled={!!chosen}
            className={chosen ? (o.id === round.answer ? "right" : o.id === chosen ? "wrong" : "") : ""}>
            {o.name}
          </button>
        ))}
      </div>
      <div className="dsk-verdict" aria-live="polite">
        {chosen && (
          <>
            <p><b>{chosen === round.answer ? "Correct." : `It was ${winner.name}.`}</b> {round.fact}</p>
            <div className="dsk-row">
              <button type="button" className="dsk-btn solid" onClick={deal}>Next question</button>
              <button type="button" className="dsk-btn" disabled={busy} onClick={() => onAsk(`What does ${winner.name} do on the Canton Network, and what has it done lately?`)}>Ask about {winner.name}</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

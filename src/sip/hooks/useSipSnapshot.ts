// @ts-nocheck — imported CIP code, kept close to the source project.
// Shared live CIPX Index snapshot + derived $CIP token price.
// Used wherever a card needs to show the current CIP sentiment gauge or
// $CIP token price (e.g. the Ask CIP drawer on /intelligence and
// /community) so the numbers always match /cipx-index and /sip-token.
import { useEffect, useMemo, useState } from "react";
import { fetchQuotes, type YahooQuote } from "@/sip/lib/yahoo";
import {
  computeSipIndexFromInception,
  sipIndexSentimentScore,
  sipSentimentLabel,
  SIP_INDEX_INCEPTION_BASELINE,
  SIP_INDEX_Y_SYMBOLS,
  SIP_PEG_RATIO,
} from "@/sip/lib/sipIndex";

// Re-export so existing imports of `SIP_PEG_RATIO` from this module keep working.
export { SIP_PEG_RATIO };

export const useSipSnapshot = () => {
  const [quotes, setQuotes] = useState<YahooQuote[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const q = await fetchQuotes(SIP_INDEX_Y_SYMBOLS);
        if (alive) setQuotes(q);
      } catch {
        /* swallow */
      } finally {
        if (alive) setLoading(false);
      }
    };
    load();
    const t = setInterval(load, 60_000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, []);

  const snap = useMemo(
    () => computeSipIndexFromInception(quotes, SIP_INDEX_INCEPTION_BASELINE),
    [quotes],
  );
  const tokenPrice = snap.value / SIP_PEG_RATIO;
  const score = sipIndexSentimentScore(snap);
  const sentiment = sipSentimentLabel(score);
  const positive = snap.changePct >= 0;

  return { snap, tokenPrice, score, sentiment, positive, loading };
};

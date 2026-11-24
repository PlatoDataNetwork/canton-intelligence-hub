/**
 * CIPX Score: a 100-point impact score for a Canton Signal.
 * Five parameters, 20 points each. Pure and deterministic so every surface shows the same number.
 */
export type ScoreInput = { title: string; description: string | null; host: string | null; source_type: string; published_at: string | null; fetched_at: string | null };
export type ScorePart = { key: string; label: string; points: number; max: 20; why: string };
export type CipxScore = { total: number; star: boolean; parts: ScorePart[] };

const has = (t: string, words: string[]) => words.filter((w) => t.includes(w)).length;
const clamp = (n: number) => Math.max(0, Math.min(20, Math.round(n)));

const CANTON = ["canton", "digital asset", "daml", "canton coin", " cc ", "global synchronizer", "super validator", "cipx"];
const MARKET = ["launch", "mainnet", "partnership", "partners", "acquir", "raise", "funding", "million", "billion", "tokeniz", "listing", "listed", "joins", "member", "integrat", "regulat", "approval", "settlement", "treasury", "bank", "etf"];
const INSTITUTIONS = ["goldman", "jpmorgan", "bny", "citi", "hsbc", "dtcc", "nasdaq", "cboe", "deutsche", "bnp", "lloyds", "isda", "broadridge", "euroclear", "microsoft", "visa", "mastercard", "s&p", "galaxy", "circle", "paypal"];
const TRUSTED = ["canton.network", "digitalasset.com", "cantonfoundation.org", "sync.global", "coindesk.com", "theblock.co", "bloomberg.com", "reuters.com", "ft.com", "wsj.com", "github.com"];

export const CIPX_STAR_THRESHOLD = 90;

export function cipxScore(i: ScoreInput, now = Date.now()): CipxScore {
  const t = ` ${(i.title + " " + (i.description || "")).toLowerCase()} `;
  const host = (i.host || "").toLowerCase().replace(/^www\./, "");

  const c = has(t, CANTON);
  const relevance = clamp(6 + c * 5);
  const m = has(t, MARKET);
  const market = clamp(4 + m * 4);
  const inst = has(t, INSTITUTIONS);
  const institutional = clamp(4 + inst * 8 + (/\$\s?\d|\d+\s?(million|billion|bn|m\b)/.test(t) ? 4 : 0));
  const trusted = TRUSTED.some((d) => host.endsWith(d));
  const credibility = clamp(i.source_type === "muse" ? 16 : trusted ? 18 : i.source_type === "github" ? 14 : host ? 12 : 8);
  const when = Date.parse(i.published_at || i.fetched_at || "");
  const days = Number.isFinite(when) ? Math.max(0, (now - when) / 864e5) : 999;
  const timeliness = clamp(days <= 1 ? 20 : days <= 3 ? 17 : days <= 7 ? 14 : days <= 30 ? 10 : days <= 90 ? 6 : 3);

  const parts: ScorePart[] = [
    { key: "relevance", label: "Canton relevance", points: relevance, max: 20, why: c ? `Mentions ${c} Canton-specific term${c > 1 ? "s" : ""}.` : "No direct Canton reference found." },
    { key: "market", label: "Market impact", points: market, max: 20, why: m ? `${m} market-moving signal${m > 1 ? "s" : ""} (launches, deals, listings, regulation).` : "No market-moving event detected." },
    { key: "institutional", label: "Institutional weight", points: institutional, max: 20, why: inst ? `Names ${inst} major institution${inst > 1 ? "s" : ""}.` : "No major institution named." },
    { key: "credibility", label: "Source credibility", points: credibility, max: 20, why: trusted ? "Official or tier-one source." : i.source_type === "muse" ? "Canton Signals briefing built from attributed sources." : i.source_type === "github" ? "Verifiable public code activity." : "Attributed secondary source." },
    { key: "timeliness", label: "Timeliness", points: timeliness, max: 20, why: days < 999 ? `Published ${days < 1 ? "within the last day" : `${Math.round(days)} days ago`}.` : "Publication date unknown." },
  ];
  const total = parts.reduce((s, p) => s + p.points, 0);
  return { total, star: total > CIPX_STAR_THRESHOLD, parts };
}

// @ts-nocheck
import { citationList, stockBriefHandler, type StockBrief } from "./stock-brief";
// Real-time AI sentiment brief for a single ticker shown on /sentiment.
// Live quote → sourced web search → structured brief. Reuse and limits are in stock-brief.ts.
const RESEARCH_TOOL = {
  type: "function" as const,
  function: {
    name: "submit_research",
    description:
      "Return a concise structured real-time research brief for a single asset, grounded in the cited web sources and live quote.",
    parameters: {
      type: "object",
      properties: {
        summary: {
          type: "string",
          description:
            "2-3 sentence plain-English overview of the asset right now. Must reference the live price and a concrete recent (last 7 days) data point.",
        },
        keyFactors: {
          type: "array",
          items: { type: "string" },
          description:
            "3-5 concrete, evidence-based drivers active in the LAST 7 DAYS. Each item must include a date or numeric anchor.",
        },
        bullCase: { type: "string", description: "1-2 sentences arguing the bullish thesis with a recent fact." },
        bearCase: { type: "string", description: "1-2 sentences arguing the bearish thesis with a recent fact." },
        recentNews: {
          type: "array",
          items: {
            type: "object",
            properties: {
              headline: { type: "string" },
              source: { type: "string" },
              date: { type: "string", description: "YYYY-MM-DD" },
              url: { type: "string" },
            },
            required: ["headline", "source", "date", "url"],
            additionalProperties: false,
          },
          description: "Pull strictly from the web citations. Prefer items dated within the last 14 days.",
        },
        outlook: { type: "string", enum: ["bullish", "neutral", "bearish"] },
        confidence: { type: "string", enum: ["low", "medium", "high"] },
        rationale: { type: "string", description: "1-2 sentences linking evidence to the outlook." },
        asOf: { type: "string", description: "ISO timestamp (UTC) reflecting when the brief was generated." },
      },
      required: [
        "summary",
        "keyFactors",
        "bullCase",
        "bearCase",
        "recentNews",
        "outlook",
        "confidence",
        "rationale",
        "asOf",
      ],
      additionalProperties: false,
    },
  },
};

interface LiveQuote {
  price?: number | null;
  change?: number | null;
  percent_change?: number | null;
  currency?: string | null;
  exchange?: string | null;
  asOf?: string | null;
}

function toTdSymbol(symbol: string): string {
  const s = symbol.trim();
  const cryptoMatch = s.match(/^([A-Z0-9]+)-USD$/i);
  if (cryptoMatch) return `${cryptoMatch[1].toUpperCase()}/USD`;
  const map: Record<string, string> = {
    "1MSTR:MIL": "1MSTR:Milan",
    "MSTR:BCBA": "MSTR:BCBA",
    "M2ST34:BVMF": "M2ST34:BVMF",
  };
  return map[s] ?? s;
}

async function fetchLiveQuote(symbol: string): Promise<LiveQuote | null> {
  const key = process.env["TWELVEDATA_API_KEY"];
  if (!key) return null;
  try {
    const u = new URL("https://api.twelvedata.com/quote");
    u.searchParams.set("symbol", toTdSymbol(symbol));
    u.searchParams.set("apikey", key);
    const r = await fetch(u.toString());
    if (!r.ok) return null;
    const j = await r.json();
    if (!j || j.status === "error") return null;
    const num = (v: unknown) => {
      const n = typeof v === "string" ? parseFloat(v) : (v as number);
      return Number.isFinite(n) ? n : null;
    };
    return {
      price: num(j.close ?? j.price),
      change: num(j.change),
      percent_change: num(j.percent_change),
      currency: j.currency ?? null,
      exchange: j.exchange ?? null,
      asOf: j.datetime ?? null,
    };
  } catch {
    return null;
  }
}

async function searchTheWeb(
  apiKey: string,
  ticker: string,
  name: string,
  exchange: string,
  quote: LiveQuote | null,
): Promise<{ content: string; citations: string[] }> {
  const today = new Date().toISOString().slice(0, 10);
  const sys = `You are a real-time financial markets research assistant. Search the live web for the most recent credible information from the last 7 days. Always include exact dates (YYYY-MM-DD), numbers, and source URLs. Prioritize today's and yesterday's news. Do not rely on training data.`;
  const quoteLine = quote?.price
    ? `Live quote (TwelveData, as of ${quote.asOf ?? "latest"}): ${quote.price} ${quote.currency ?? ""} (${quote.percent_change ?? "?"}% intraday).`
    : `No live quote available — fetch the latest price yourself.`;
  const user = `Today is ${today}. Research ${ticker} (${name}${exchange ? `, ${exchange}` : ""}).
${quoteLine}

Provide a real-time market sentiment briefing. Required:
1. Current price and trend over the LAST 7 DAYS (cite the source and date).
2. Catalysts and news from the LAST 7 DAYS — list each headline with its date and outlet URL.
3. Analyst notes / rating changes from the last 14 days, if any.
4. Bull vs bear arguments grounded ONLY in the above evidence.
5. Short-term outlook (next 1-4 weeks).

Return concrete dated facts, not generic background.`;

  const { webResearch } = await import("@/lib/server/ai-gateway");
  return webResearch(apiKey, { instructions: sys, input: user, maxSearches: 4 });
}

async function generateResearch(
  ticker: string,
  name: string,
  exchange: string,
  ySymbol: string | undefined,
  aiKey: string,
): Promise<StockBrief> {
  const quote = await fetchLiveQuote(ySymbol ?? ticker);
  const out = await searchTheWeb(aiKey, ticker, name, exchange, quote);

  const nowIso = new Date().toISOString();
  const sys = `You are a rigorous real-time market research analyst. Convert the live quote and web research into a structured brief by calling submit_research.

Hard rules:
- Use ONLY facts present in the live quote and web research/citations. Never invent URLs, prices, or quotes.
- Every keyFactor and the summary must reference a specific date or number from the inputs.
- Prefer information dated within the last 7 days.
- recentNews items must come strictly from the provided citations.
- Set asOf to ${nowIso}.`;

  const userPrompt = `Asset: ${ticker} (${name})${exchange ? ` · ${exchange}` : ""}
Today (UTC): ${nowIso}

--- LIVE QUOTE (TwelveData) ---
${quote ? JSON.stringify(quote, null, 2) : "(no live quote available)"}

--- WEB RESEARCH (last 7 days, grounded) ---
${out.content}

--- WEB CITATIONS ---
${citationList(out)}

Now call submit_research.`;

  const r = await (await import("@/lib/server/ai-gateway")).aiChat(aiKey, {
      messages: [
        { role: "system", content: sys },
        { role: "user", content: userPrompt },
      ],
      tools: [RESEARCH_TOOL],
      tool_choice: { type: "function", function: { name: "submit_research" } },
    });
  if (!r.ok) {
    const txt = await r.text();
    throw new Error(`AI gateway error [${r.status}]: ${txt}`);
  }
  const data = await r.json();
  const argStr = data?.choices?.[0]?.message?.tool_calls?.[0]?.function?.arguments;
  let parsed: Record<string, unknown> = {};
  if (typeof argStr === "string") {
    try { parsed = JSON.parse(argStr); } catch { parsed = {}; }
  }
  return { research: parsed, quote, sources: out.citations, fetchedAt: nowIso };
}

export default stockBriefHandler("analyst_research_cache", "research", (s, aiKey) =>
  generateResearch(s.ticker, s.name, s.exchange ?? "", s.ySymbol, aiKey));

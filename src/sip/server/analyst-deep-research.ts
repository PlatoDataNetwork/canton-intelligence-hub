// @ts-nocheck
import { citationList, stockBriefHandler, type StockBrief } from "./stock-brief";
// Long-form "CIP Research" report for a single ticker.
// Produces a deeper, multi-section research report — distinct from the shorter
// sentiment brief in `analyst-research`. Same data sources (TwelveData live
// quote + live web search), but the structuring schema
// is heavier: executive summary, fundamentals, technicals, catalysts, risks,
// valuation, scenarios, outlook, and cited sources.
const REPORT_TOOL = {
  type: "function" as const,
  function: {
    name: "submit_report",
    description:
      "Return a thorough, multi-section research report for a single asset, grounded ONLY in the supplied live quote and web research/citations.",
    parameters: {
      type: "object",
      properties: {
        executiveSummary: {
          type: "string",
          description:
            "4-6 sentence executive summary covering what the company/asset does, current price context, and the dominant narrative driving it right now. Must reference at least one specific dated fact from the inputs.",
        },
        thesis: {
          type: "string",
          description: "2-3 sentences stating the core investment thesis right now.",
        },
        fundamentals: {
          type: "array",
          items: { type: "string" },
          description:
            "3-6 bullet points covering business model, revenue/earnings trajectory, balance sheet, and competitive position. Cite numbers when possible.",
        },
        technicals: {
          type: "array",
          items: { type: "string" },
          description:
            "3-5 bullets describing recent price action, key levels, momentum, volume, and trend versus benchmarks (last 30-90 days).",
        },
        catalysts: {
          type: "array",
          items: {
            type: "object",
            properties: {
              title: { type: "string" },
              date: { type: "string", description: "YYYY-MM-DD or 'TBD'" },
              impact: { type: "string", enum: ["bullish", "neutral", "bearish"] },
              detail: { type: "string" },
            },
            required: ["title", "impact", "detail"],
            additionalProperties: false,
          },
          description: "Upcoming or very recent catalysts that move the asset.",
        },
        risks: {
          type: "array",
          items: { type: "string" },
          description: "3-5 concrete downside risks grounded in the inputs.",
        },
        valuation: {
          type: "string",
          description:
            "1-2 paragraphs on valuation: relevant multiples, peer comparison, or on-chain/network metrics where applicable.",
        },
        scenarios: {
          type: "object",
          properties: {
            bull: { type: "string", description: "Bullish 6-12 month scenario with a price/level anchor." },
            base: { type: "string", description: "Base-case 6-12 month scenario." },
            bear: { type: "string", description: "Bearish 6-12 month scenario with a price/level anchor." },
          },
          required: ["bull", "base", "bear"],
          additionalProperties: false,
        },
        outlook: { type: "string", enum: ["bullish", "neutral", "bearish"] },
        confidence: { type: "string", enum: ["low", "medium", "high"] },
        rating: {
          type: "string",
          enum: ["Strong Buy", "Buy", "Hold", "Sell", "Strong Sell"],
        },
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
          description: "Pull strictly from the web citations.",
        },
        asOf: { type: "string", description: "ISO timestamp (UTC) when this report was generated." },
      },
      required: [
        "executiveSummary",
        "thesis",
        "fundamentals",
        "technicals",
        "catalysts",
        "risks",
        "valuation",
        "scenarios",
        "outlook",
        "confidence",
        "rating",
        "recentNews",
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

// Yahoo-style symbols (e.g. BTC-USD, 1MSTR:MIL) need to be remapped for TwelveData.
function toTdSymbol(symbol: string): string {
  const s = symbol.trim();
  // Crypto pairs: BTC-USD -> BTC/USD
  const cryptoMatch = s.match(/^([A-Z0-9]+)-USD$/i);
  if (cryptoMatch) return `${cryptoMatch[1].toUpperCase()}/USD`;
  // Yahoo international suffixes -> TwelveData exchange MICs.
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
  const sys = `You are a senior equity/crypto research analyst. Search the live web. Always include exact dates (YYYY-MM-DD), numbers, and source URLs. Do not rely on training data — every claim must trace to a citation.`;
  const quoteLine = quote?.price
    ? `Live quote (TwelveData, as of ${quote.asOf ?? "latest"}): ${quote.price} ${quote.currency ?? ""} (${quote.percent_change ?? "?"}% intraday).`
    : `No live quote available — fetch the latest price yourself.`;
  const brief = (sections: string) => `Today is ${today}. Research ${ticker} (${name}${exchange ? `, ${exchange}` : ""}) for an analyst's dossier.
${quoteLine}

Cover only these, with dated citations:
${sections}

Return concrete, dated, sourced facts as short bullets. No filler.`;
  const { webResearch } = await import("@/lib/server/ai-gateway");
  // Two halves at the same time: one long run keeps the first visitor waiting about two minutes.
  const parts = await Promise.all([
    `1. Business / asset overview and current narrative.
2. Fundamentals: revenue, earnings, margins, balance sheet, network metrics if crypto. Cite the most recent quarterly or on-chain figures.
3. Comparable peers and relative valuation.
4. Risks (regulatory, competitive, macro, idiosyncratic).`,
    `1. Technicals: price action over last 30-90 days, key support/resistance, momentum vs benchmarks.
2. Upcoming catalysts in the next 1-3 months (earnings dates, product launches, regulatory events, halvings, etc).
3. Material news in the last 30 days (with dates and URLs).
4. Analyst ratings and price targets from the last 30 days.`,
  ].map((sections) => webResearch(apiKey, { instructions: sys, input: brief(sections), maxSearches: 4 })));
  return { content: parts.map((p) => p.content).join("\n\n"), citations: [...new Set(parts.flatMap((p) => p.citations))] };
}

async function generateReport(
  ticker: string,
  name: string,
  exchange: string,
  ySymbol: string | undefined,
  aiKey: string,
): Promise<StockBrief> {
  const quote = await fetchLiveQuote(ySymbol ?? ticker);

  const out = await searchTheWeb(aiKey, ticker, name, exchange, quote);

  const nowIso = new Date().toISOString();
  const sys = `You are a rigorous senior research analyst. Convert the live quote and web research dossier into a structured long-form report by calling submit_report.

Hard rules:
- Use ONLY facts present in the live quote and web research/citations. Never invent URLs, prices, or quotes.
- Every section should reference specific dates or numbers from the inputs.
- recentNews items must come strictly from the provided citations.
- Set asOf to ${nowIso}.
- Be specific and concrete; no generic filler.`;

  const userPrompt = `Asset: ${ticker} (${name})${exchange ? ` · ${exchange}` : ""}
Today (UTC): ${nowIso}

--- LIVE QUOTE (TwelveData) ---
${quote ? JSON.stringify(quote, null, 2) : "(no live quote available)"}

--- WEB DOSSIER (last 30 days, grounded) ---
${out.content}

--- WEB CITATIONS ---
${citationList(out)}

Now call submit_report.`;

  const r = await (await import("@/lib/server/ai-gateway")).aiChat(aiKey, {
      messages: [
        { role: "system", content: sys },
        { role: "user", content: userPrompt },
      ],
      tools: [REPORT_TOOL],
      tool_choice: { type: "function", function: { name: "submit_report" } },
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
  return { report: parsed, quote, sources: out.citations, fetchedAt: nowIso };
}

export default stockBriefHandler("analyst_reports_cache", "report", (s, aiKey) =>
  generateReport(s.ticker, s.name, s.exchange ?? "", s.ySymbol, aiKey));

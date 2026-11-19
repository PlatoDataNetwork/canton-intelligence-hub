// @ts-nocheck
// Long-form "CIP Research" report for a single ticker.
// Produces a deeper, multi-section research report — distinct from the shorter
// sentiment brief in `analyst-research`. Same data sources (TwelveData live
// quote + Perplexity sonar-pro grounded search), but the structuring schema
// is heavier: executive summary, fundamentals, technicals, catalysts, risks,
// valuation, scenarios, outlook, and cited sources.
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

interface Payload {
  ticker: string;
  name?: string;
  exchange?: string;
  ySymbol?: string;
}

const REPORT_TOOL = {
  type: "function" as const,
  function: {
    name: "submit_report",
    description:
      "Return a thorough, multi-section research report for a single asset, grounded ONLY in the supplied live quote and Perplexity research/citations.",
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
          description: "Pull strictly from the Perplexity citations.",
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

async function runPerplexity(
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
  const user = `Today is ${today}. Produce a thorough research dossier on ${ticker} (${name}${exchange ? `, ${exchange}` : ""}).
${quoteLine}

Cover, with dated citations:
1. Business / asset overview and current narrative.
2. Fundamentals: revenue, earnings, margins, balance sheet, network metrics if crypto. Cite the most recent quarterly or on-chain figures.
3. Technicals: price action over last 30-90 days, key support/resistance, momentum vs benchmarks.
4. Upcoming catalysts in the next 1-3 months (earnings dates, product launches, regulatory events, halvings, etc).
5. Material news in the last 30 days (with dates and URLs).
6. Analyst ratings and price targets from the last 30 days.
7. Risks (regulatory, competitive, macro, idiosyncratic).
8. Comparable peers and relative valuation.

Return concrete, dated, sourced facts. No filler.`;

  const r = await fetch("https://api.perplexity.ai/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "sonar-pro",
      messages: [
        { role: "system", content: sys },
        { role: "user", content: user },
      ],
      search_recency_filter: "month",
      temperature: 0.1,
      max_tokens: 2200,
    }),
  });
  if (!r.ok) {
    const txt = await r.text();
    throw new Error(`Perplexity error [${r.status}]: ${txt}`);
  }
  const data = await r.json();
  return {
    content: data?.choices?.[0]?.message?.content ?? "",
    citations: Array.isArray(data?.citations) ? data.citations : [],
  };
}

interface GenerateResult {
  report: Record<string, unknown>;
  quote: LiveQuote | null;
  sources: string[];
  fetchedAt: string;
}

async function generateReport(
  ticker: string,
  name: string,
  exchange: string,
  ySymbol: string | undefined,
  lovableKey: string,
  pplxKey: string,
): Promise<GenerateResult> {
  const quote = await fetchLiveQuote(ySymbol ?? ticker);

  const out = await runPerplexity(pplxKey, ticker, name, exchange, quote);
  const perplexityContent = out.content;
  const perplexityCitations = out.citations;

  const nowIso = new Date().toISOString();
  const sys = `You are a rigorous senior research analyst. Convert the live quote and Perplexity dossier into a structured long-form report by calling submit_report.

Hard rules:
- Use ONLY facts present in the live quote and Perplexity research/citations. Never invent URLs, prices, or quotes.
- Every section should reference specific dates or numbers from the inputs.
- recentNews items must come strictly from the provided citations.
- Set asOf to ${nowIso}.
- Be specific and concrete; no generic filler.`;

  const userPrompt = `Asset: ${ticker} (${name})${exchange ? ` · ${exchange}` : ""}
Today (UTC): ${nowIso}

--- LIVE QUOTE (TwelveData) ---
${quote ? JSON.stringify(quote, null, 2) : "(no live quote available)"}

--- PERPLEXITY DOSSIER (last 30 days, grounded) ---
${perplexityContent}

--- PERPLEXITY CITATIONS ---
${perplexityCitations.map((u, i) => `[${i + 1}] ${u}`).join("\n") || "(none)"}

Now call submit_report.`;

  const r = await fetch(`${(await import("@/lib/server/ai-gateway")).aiGateway()?.baseURL}/chat/completions`, {
    method: "POST",
    headers: { Authorization: `Bearer ${lovableKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "google/gemini-2.5-flash",
      messages: [
        { role: "system", content: sys },
        { role: "user", content: userPrompt },
      ],
      tools: [REPORT_TOOL],
      tool_choice: { type: "function", function: { name: "submit_report" } },
    }),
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
  return { report: parsed, quote, sources: perplexityCitations, fetchedAt: nowIso };
}

async function readCache(ticker: string): Promise<GenerateResult | null> {
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_SERVICE_ROLE_KEY"] ?? process.env["SUPABASE_ANON_KEY"];
  if (!url || !key) return null;
  try {
    const r = await fetch(
      `${url}/rest/v1/analyst_reports_cache?ticker=eq.${encodeURIComponent(ticker)}&select=report,quote,sources,fetched_at`,
      { headers: { apikey: key, Authorization: `Bearer ${key}` } },
    );
    if (!r.ok) return null;
    const rows = await r.json();
    if (!Array.isArray(rows) || rows.length === 0) return null;
    const row = rows[0];
    return {
      report: row.report ?? {},
      quote: row.quote ?? null,
      sources: Array.isArray(row.sources) ? row.sources : [],
      fetchedAt: row.fetched_at,
    };
  } catch { return null; }
}

async function writeCache(
  ticker: string,
  name: string,
  exchange: string,
  result: GenerateResult,
): Promise<void> {
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_SERVICE_ROLE_KEY"];
  if (!url || !key) return;
  try {
    await fetch(`${url}/rest/v1/analyst_reports_cache?on_conflict=ticker`, {
      method: "POST",
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
        Prefer: "resolution=merge-duplicates,return=minimal",
      },
      body: JSON.stringify({
        ticker,
        name,
        exchange,
        report: result.report,
        quote: result.quote,
        sources: result.sources,
        fetched_at: result.fetchedAt,
        updated_at: new Date().toISOString(),
      }),
    });
  } catch { /* ignore */ }
}

const handler = async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const body = (await req.json()) as Payload & { force?: boolean };
    const { ticker, name, exchange, ySymbol, force } = body;
    if (!ticker) return json({ error: "missing ticker" }, 400);

    // Serve from cache by default — much faster than re-running Perplexity + AI.
    if (!force) {
      const cached = await readCache(ticker);
      if (cached) return json({ ...cached, cached: true });
    }

    const lovableKey = (await import("@/lib/server/ai-gateway")).aiGateway()?.apiKey;
    if (!lovableKey) return json({ error: "LOVABLE_API_KEY not configured" }, 500);
    const pplxKey = process.env["PERPLEXITY_API_KEY"];
    if (!pplxKey) return json({ error: "PERPLEXITY_API_KEY not configured" }, 500);

    let result: GenerateResult;
    try {
      result = await generateReport(ticker, name ?? ticker, exchange ?? "", ySymbol, lovableKey, pplxKey);
    } catch (e) {
      // On failure, try to serve any stale cache rather than hard-failing.
      const stale = await readCache(ticker);
      if (stale) return json({ ...stale, cached: true, stale: true });
      return json({ error: e instanceof Error ? e.message : String(e) }, 502);
    }

    await writeCache(ticker, name ?? ticker, exchange ?? "", result);
    return json({ ...result, cached: false });
  } catch (err) {
    return json({ error: err instanceof Error ? err.message : String(err) }, 500);
  }
};
export default handler;

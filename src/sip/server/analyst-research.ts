// @ts-nocheck
import { analystSymbolFor } from "./allowed-symbols";
// Real-time AI sentiment brief for a single ticker shown on /sentiment.
// Cache-first: serves from `analyst_research_cache` (refreshed daily by
// `analyst-research-refresh`) so the overlay returns instantly. On a cache
// miss (or `force: true`) it regenerates: TwelveData live quote → Perplexity
// sonar-pro grounded search → Lovable AI Gateway (Gemini) tool-call structuring.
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
  force?: boolean;
}

const RESEARCH_TOOL = {
  type: "function" as const,
  function: {
    name: "submit_research",
    description:
      "Return a concise structured real-time research brief for a single asset, grounded in the cited Perplexity sources and live quote.",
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
          description: "Pull strictly from the Perplexity citations. Prefer items dated within the last 14 days.",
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

async function runPerplexity(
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

  const r = await fetch("https://api.perplexity.ai/chat/completions", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "sonar-pro",
      messages: [
        { role: "system", content: sys },
        { role: "user", content: user },
      ],
      search_recency_filter: "week",
      temperature: 0.1,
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
  research: Record<string, unknown>;
  quote: LiveQuote | null;
  sources: string[];
  fetchedAt: string;
}

async function generateResearch(
  ticker: string,
  name: string,
  exchange: string,
  ySymbol: string | undefined,
  lovableKey: string,
  pplxKey: string,
): Promise<GenerateResult> {
  const quote = await fetchLiveQuote(ySymbol ?? ticker);
  const out = await runPerplexity(pplxKey, ticker, name, exchange, quote);

  const nowIso = new Date().toISOString();
  const sys = `You are a rigorous real-time market research analyst. Convert the live quote and Perplexity research into a structured brief by calling submit_research.

Hard rules:
- Use ONLY facts present in the live quote and Perplexity research/citations. Never invent URLs, prices, or quotes.
- Every keyFactor and the summary must reference a specific date or number from the inputs.
- Prefer information dated within the last 7 days.
- recentNews items must come strictly from the provided citations.
- Set asOf to ${nowIso}.`;

  const userPrompt = `Asset: ${ticker} (${name})${exchange ? ` · ${exchange}` : ""}
Today (UTC): ${nowIso}

--- LIVE QUOTE (TwelveData) ---
${quote ? JSON.stringify(quote, null, 2) : "(no live quote available)"}

--- PERPLEXITY RESEARCH (last 7 days, grounded) ---
${out.content}

--- PERPLEXITY CITATIONS ---
${out.citations.map((u, i) => `[${i + 1}] ${u}`).join("\n") || "(none)"}

Now call submit_research.`;

  const r = await fetch(`${(await import("@/lib/server/ai-gateway")).aiGateway()?.baseURL}/chat/completions`, {
    method: "POST",
    headers: { Authorization: `Bearer ${lovableKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "google/gemini-2.5-flash",
      messages: [
        { role: "system", content: sys },
        { role: "user", content: userPrompt },
      ],
      tools: [RESEARCH_TOOL],
      tool_choice: { type: "function", function: { name: "submit_research" } },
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
  return { research: parsed, quote, sources: out.citations, fetchedAt: nowIso };
}

async function readCache(ticker: string): Promise<GenerateResult | null> {
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_SERVICE_ROLE_KEY"] ?? process.env["SUPABASE_ANON_KEY"];
  if (!url || !key) return null;
  try {
    const r = await fetch(
      `${url}/rest/v1/analyst_research_cache?ticker=eq.${encodeURIComponent(ticker)}&select=research,quote,sources,fetched_at`,
      { headers: { apikey: key, Authorization: `Bearer ${key}` } },
    );
    if (!r.ok) return null;
    const rows = await r.json();
    if (!Array.isArray(rows) || rows.length === 0) return null;
    const row = rows[0];
    return {
      research: row.research ?? {},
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
    await fetch(`${url}/rest/v1/analyst_research_cache?on_conflict=ticker`, {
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
        research: result.research,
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
    const body = (await req.json()) as Payload;
    const known = typeof body?.ticker === "string" ? analystSymbolFor(body.ticker.trim()) : undefined;
    if (!known) return json({ error: "unsupported ticker" }, 400);
    // Use the server's own symbol details; never trust caller-supplied quote symbols.
    const { ticker, name, exchange, ySymbol } = known;
    const force = body.force === true;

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
      result = await generateResearch(ticker, name ?? ticker, exchange ?? "", ySymbol, lovableKey, pplxKey);
    } catch (e) {
      // On failure, fall back to any stale cache.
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

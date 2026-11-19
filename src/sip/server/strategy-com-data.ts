// @ts-nocheck
// Scrapes strategy.com per-ticker pages via Firecrawl and returns the issuer
// KPIs (price, market cap, BTC reserves, mNAV, dividend coverage, etc.) as
// structured JSON. Used by the constituent research slide-out on /cipx-index.

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const TICKER_TO_PATH: Record<string, string> = {
  MSTR: "/",
  STRC: "/strc",
  STRD: "/strd",
  STRK: "/strk",
  STRF: "/strf",
  BTC: "/btc",
};

interface Kpi {
  label: string;
  value: string;
  delta?: string;
}

/**
 * Strategy.com renders each KPI as three consecutive non-empty lines:
 *   Label
 *   Value (e.g. "$187.59" or "1,417%")
 *   Optional delta (e.g. "+$7.75 (4.31%)")
 * Sections are separated by "* * *". This parser walks the markdown and
 * groups runs of non-link lines into label/value/delta tuples.
 */
function parseKpis(md: string): Kpi[] {
  const lines = md
    .split(/\r?\n/)
    .map((l) => l.trim())
    // Drop nav rows (links), images, separators, and noise.
    .filter(
      (l) =>
        l.length > 0 &&
        !/^\[.+\]\(.+\)$/.test(l) &&
        !/^!\[.*\]\(.+\)$/.test(l) &&
        l !== "* * *" &&
        l !== "---" &&
        !/^Dashboard/i.test(l) &&
        !/^Learn More$/i.test(l) &&
        !/^Vote$/i.test(l) &&
        !/^Dividends$/i.test(l),
    );

  const kpis: Kpi[] = [];
  // Heuristic: a "value" line starts with a digit, currency symbol, ₿/$, or
  // "+", or contains a % sign and is short.
  const isValue = (l: string) =>
    /^[+\-]?[\$₿]?[\d,.]+/.test(l) || /^-\d/.test(l);
  const isDelta = (l: string) =>
    /^[+\-]\$?[\d,.]+\s*\(/.test(l) || /^[+\-][\d.]+\s*\(/.test(l);

  for (let i = 0; i < lines.length; i++) {
    const label = lines[i];
    const value = lines[i + 1];
    if (!value) break;
    if (isValue(label)) continue; // current line is itself a value, skip
    if (!isValue(value)) continue;
    const maybeDelta = lines[i + 2];
    const kpi: Kpi = { label, value };
    if (maybeDelta && isDelta(maybeDelta)) {
      kpi.delta = maybeDelta;
      i += 2;
    } else {
      i += 1;
    }
    kpis.push(kpi);
  }
  return kpis;
}

function pickKpi(kpis: Kpi[], match: RegExp): Kpi | undefined {
  return kpis.find((k) => match.test(k.label));
}

const handler = async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const url = new URL(req.url);
    const tickerRaw =
      url.searchParams.get("ticker") ??
      (await req
        .clone()
        .json()
        .catch(() => ({})))?.ticker;
    const ticker = String(tickerRaw ?? "").toUpperCase();
    const path = TICKER_TO_PATH[ticker];
    if (!path) {
      return new Response(
        JSON.stringify({ error: `Unsupported ticker: ${ticker}` }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    return new Response(JSON.stringify({ error: "Live data is unavailable." }), { status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    const FIRECRAWL_API_KEY = "";

    const targetUrl = `https://www.strategy.com${path}`;
    const fcRes = await fetch("https://api.firecrawl.dev/v2/scrape", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${FIRECRAWL_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        url: targetUrl,
        formats: ["markdown"],
        onlyMainContent: true,
      }),
    });

    if (!fcRes.ok) {
      const errText = await fcRes.text();
      console.error("Firecrawl error:", fcRes.status, errText);
      return new Response(
        JSON.stringify({
          error:
            fcRes.status === 402
              ? "Firecrawl credits exhausted."
              : `Firecrawl request failed (${fcRes.status})`,
        }),
        { status: fcRes.status, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const fcJson = await fcRes.json();
    const md: string =
      fcJson?.data?.markdown ??
      fcJson?.markdown ??
      "";

    const kpis = parseKpis(md);

    // Convenience: pick out the highest-priority KPIs for the report header.
    const featured = {
      price: pickKpi(kpis, new RegExp(`^${ticker} Price$`, "i")) ?? pickKpi(kpis, /Price$/i),
      marketCap: pickKpi(kpis, /^Market Cap/i),
      btcReserve: pickKpi(kpis, /^BTC Reserve/i),
      btcHoldings: pickKpi(kpis, /^BTC$/i),
      mnav: pickKpi(kpis, /^mNAV$/i),
      effectiveYield: pickKpi(kpis, /Effective Yield/i),
      currentDividend: pickKpi(kpis, /^Current Dividend/i),
      annualDividends: pickKpi(kpis, /^Annual Dividends/i),
      btcPerShare: pickKpi(kpis, /Bitcoin Per Share/i),
      mstrCorr: pickKpi(kpis, /^MSTR Correlation/i),
      btcCorr: pickKpi(kpis, /^BTC Correlation/i),
      histVol30: pickKpi(kpis, /^Hist Volatility \(30D\)/i),
      impliedVol: pickKpi(kpis, /^Implied Volatility/i),
      enterpriseValue: pickKpi(kpis, /^Enterprise Value/i),
      debt: pickKpi(kpis, /^Debt/i),
      btcYears: pickKpi(kpis, /BTC Years of Dividend Coverage/i),
      bseReturn: pickKpi(kpis, /^BSE Return/i),
      oneYearReturn: pickKpi(kpis, /^1Y Return/i),
      sharpe: pickKpi(kpis, /Sharpe/i),
      recordDate: pickKpi(kpis, /Record Date/i),
      nextPayout: pickKpi(kpis, /Next Payout/i),
    };

    return new Response(
      JSON.stringify({
        ticker,
        sourceUrl: targetUrl,
        fetchedAt: new Date().toISOString(),
        featured,
        kpis,
      }),
      {
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json",
          "Cache-Control": "public, max-age=300",
        },
      },
    );
  } catch (e) {
    console.error("strategy-com-data error:", e);
    return new Response(
      JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
};
export default handler;

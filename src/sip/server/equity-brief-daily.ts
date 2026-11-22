// @ts-nocheck
// Daily-cached per-equity AI research brief.
// - GET/POST { ticker, snapshot? } → returns the cached brief if generated within
//   the same UTC day; otherwise generates a fresh one via Lovable AI and stores it.
// - Cache lives in public.equity_briefs (publicly readable, written by service role).
import { createClient } from "@supabase/supabase-js";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });

const ALLOWED = new Set(["MSTR", "STRC", "STRD", "STRK", "STRF", "BTC"]);

interface Contribution {
  ticker: string;
  name?: string;
  price?: number | null;
  changePct?: number;
}

interface Snapshot {
  value?: number;
  changePct?: number;
  contributions?: Contribution[];
}

const NAMES: Record<string, string> = {
  MSTR: "Strategy Inc. Class A Common Stock",
  STRC: "Strategy Variable Rate Series A Stretch Preferred",
  STRD: "Strategy 10% Series A Perpetual Stride Preferred",
  STRK: "Strategy 8% Series A Perpetual Strike Preferred",
  STRF: "Strategy 10% Series A Perpetual Strife Preferred",
  BTC: "Bitcoin",
};

const buildPrompt = (
  ticker: string,
  snap: Snapshot,
  focus: Contribution | null,
) => {
  const lines = (snap.contributions ?? [])
    .slice(0, 8)
    .map(
      (c) =>
        `- ${c.ticker} (${c.name ?? NAMES[c.ticker] ?? c.ticker}): ${
          c.price != null ? `$${Number(c.price).toFixed(2)}` : "n/a"
        }, 24h ${Number(c.changePct ?? 0).toFixed(2)}%`,
    )
    .join("\n");

  return `Saylor Index Protocol — daily constituent research report
Focus ticker: ${ticker} (${focus?.name ?? NAMES[ticker] ?? ticker})
Live price: ${focus?.price != null ? `$${Number(focus.price).toFixed(2)}` : "n/a"}
24h move: ${Number(focus?.changePct ?? 0).toFixed(2)}%
Index weight: 16.67% (dollar-weighted basket of MSTR, STRC, STRD, STRK, STRF, BTC — equal $ at CIP Inception (May 1, 2026), buy-and-hold)
Index level: ${(snap.value ?? 0).toFixed(2)} (24h ${Number(snap.changePct ?? 0).toFixed(2)}%)

Other constituents (24h):
${lines}

Write a DAILY institutional research report on **${ticker}** in markdown (450–650 words). Use EXACTLY these section headings (bold, on their own line) so the client can render anchors:
**TL;DR**
**Instrument Profile**
**Today's Drivers**
**Index Contribution**
**Risk Factors**
**What to Watch**

Rules:
- TL;DR: 3 punchy bullets a busy reader can scan in 15 seconds.
- Use only the numbers above; never invent prices, news, or quotes.
- Be precise about ${ticker} (issuer, security type, payout if a preferred).
- Quote the math on index contribution (each leg ≈ 16.67%).
- Institutional, neutral, dense. No hype, no disclaimers.`;
};

// ---------------------------------------------------------------------------
// Server-side live snapshot (used when no client snapshot is supplied, e.g.
// the nightly cron pre-warm). Mirrors src/lib/sipIndex.ts: inception-anchored,
// equal-dollar basket at the May 1, 2026 baseline.
// ---------------------------------------------------------------------------
const INCEPTION_BASE: Record<string, number> = {
  MSTR: 177.17, STRC: 99.86, STRD: 77.19, STRK: 79.69, STRF: 101, BTC: 78331.2,
};
const YSYM: Record<string, string> = {
  MSTR: "MSTR", STRC: "STRC", STRD: "STRD", STRK: "STRK", STRF: "STRF", BTC: "BTC-USD",
};

async function fetchLiveSnapshot(): Promise<Snapshot> {
  const legs = Object.keys(INCEPTION_BASE);
  const results = await Promise.all(
    legs.map(async (t) => {
      try {
        const res = await fetch(
          `https://query1.finance.yahoo.com/v8/finance/chart/${YSYM[t]}?range=1d&interval=1d`,
          { headers: { "User-Agent": "Mozilla/5.0 CIP-Server" } },
        );
        if (!res.ok) return null;
        const j = await res.json();
        const meta = j?.chart?.result?.[0]?.meta;
        const price = meta?.regularMarketPrice;
        const prev = meta?.chartPreviousClose ?? meta?.previousClose;
        if (typeof price !== "number" || !Number.isFinite(price) || price <= 0) return null;
        const changePct =
          typeof prev === "number" && prev > 0 ? (price / prev - 1) * 100 : 0;
        return { ticker: t, name: NAMES[t], price, changePct };
      } catch {
        return null;
      }
    }),
  );
  const contributions = results.filter(Boolean) as Contribution[];
  let sum = 0;
  let n = 0;
  for (const c of contributions) {
    const b = INCEPTION_BASE[c.ticker];
    if (b > 0 && c.price != null) { sum += Number(c.price) / b; n++; }
  }
  const value = n ? (1000 * sum) / n : undefined;
  const changePct = contributions.length
    ? contributions.reduce((a, c) => a + Number(c.changePct ?? 0), 0) / contributions.length
    : 0;
  return { value, changePct, contributions };
}

const handler = async (req: Request): Promise<Response> => {

  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const body = req.method === "POST" ? await req.json().catch(() => ({})) : {};
    const url = new URL(req.url);
    const ticker = String(body?.ticker ?? url.searchParams.get("ticker") ?? "").toUpperCase();
    // Forced refreshes are only honoured for the scheduled job (cron secret); public callers get the daily cache.
    const cronSecret = process.env["LOVABLE_CRON_SECRET"];
    const isCron = !!cronSecret && req.headers.get("x-cron-secret") === cronSecret;
    const force = isCron && (body?.force === true || url.searchParams.get("force") === "1");

    if (!ALLOWED.has(ticker)) {
      return json({ error: "Unsupported ticker" }, 400);
    }

    const SUPABASE_URL = process.env["SUPABASE_URL"];
    const SERVICE_KEY = process.env["SUPABASE_SERVICE_ROLE_KEY"];
    const LOVABLE_API_KEY = (await import("@/lib/server/ai-gateway")).aiGateway()?.apiKey;
    if (!SUPABASE_URL || !SERVICE_KEY) throw new Error("Supabase env missing");
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY missing");

    const supabase = createClient(SUPABASE_URL, SERVICE_KEY);

    // 1) Try cache (one row per ticker; refresh once per UTC day).
    const { data: cached } = await supabase
      .from("equity_briefs")
      .select("*")
      .eq("ticker", ticker)
      .maybeSingle();

    const isFresh = (ts: string | null | undefined) => {
      if (!ts) return false;
      const a = new Date(ts);
      const b = new Date();
      return (
        a.getUTCFullYear() === b.getUTCFullYear() &&
        a.getUTCMonth() === b.getUTCMonth() &&
        a.getUTCDate() === b.getUTCDate()
      );
    };

    if (cached && !force && isFresh(cached.generated_at)) {
      return json({
        ticker,
        brief: cached.brief,
        generatedAt: cached.generated_at,
        price: cached.price,
        changePct: cached.change_pct,
        inceptionPct: cached.inception_pct,
        cached: true,
      });
    }

    // 2) Build prompt from client snapshot, or fetch live quotes server-side.
    // Always use server-fetched quotes; caller-supplied snapshots are never trusted for the shared brief.
    const snap: Snapshot = await fetchLiveSnapshot();
    const focus =
      (snap.contributions ?? []).find((c) => c.ticker === ticker) ?? null;


    const prompt = buildPrompt(ticker, snap, focus);

    const aiRes = await fetch(`${(await import("@/lib/server/ai-gateway")).aiGateway()?.baseURL}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          {
            role: "system",
            content:
              "You are an institutional market strategist. Produce concise, factual research briefs grounded only in the data provided. Never invent prices, news, or quotes.",
          },
          { role: "user", content: prompt },
        ],
      }),
    });

    if (!aiRes.ok) {
      const t = await aiRes.text();
      console.error("AI gateway error:", aiRes.status, t);
      // Fall back to last-known cache if anything is stored.
      if (cached) {
        return json({
          ticker,
          brief: cached.brief,
          generatedAt: cached.generated_at,
          price: cached.price,
          changePct: cached.change_pct,
          inceptionPct: cached.inception_pct,
          cached: true,
          stale: true,
        });
      }
      const status = aiRes.status === 429 || aiRes.status === 402 ? aiRes.status : 500;
      return json(
        {
          error:
            aiRes.status === 429
              ? "Rate limit exceeded. Try again shortly."
              : aiRes.status === 402
                ? "AI credits exhausted."
                : "AI service unavailable",
        },
        status,
      );
    }

    const aiJson = await aiRes.json();
    const brief: string = aiJson?.choices?.[0]?.message?.content ?? "";

    const inceptionBase: Record<string, number> = {
      MSTR: 177.17, STRC: 99.86, STRD: 77.19, STRK: 79.69, STRF: 101, BTC: 78331.2,
    };
    const base = inceptionBase[ticker];
    const inceptionPct =
      focus?.price != null && base ? (Number(focus.price) / base - 1) * 100 : null;

    const row = {
      ticker,
      brief,
      price: focus?.price ?? null,
      change_pct: focus?.changePct ?? null,
      inception_pct: inceptionPct,
      index_value: snap.value ?? null,
      generated_at: new Date().toISOString(),
    };

    const { error: upErr } = await supabase
      .from("equity_briefs")
      .upsert(row, { onConflict: "ticker" });
    if (upErr) console.error("equity_briefs upsert error:", upErr);

    return json({
      ticker,
      brief,
      generatedAt: row.generated_at,
      price: row.price,
      changePct: row.change_pct,
      inceptionPct: row.inception_pct,
      cached: false,
    });
  } catch (e) {
    console.error("equity-brief-daily error:", e);
    return json({ error: e instanceof Error ? e.message : "Unknown error" }, 500);
  }
};
export default handler;

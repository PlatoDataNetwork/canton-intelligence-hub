// @ts-nocheck
// Generates a concise live research brief on the CIPX Index using Lovable AI.
// Input: { snapshot: { value, changePct, contributions:[{ticker,name,changePct,price}] } }
// Output: { brief: string (markdown) }

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

// Abuse guard: identical requests reuse one cached brief for 4h, and each caller/isolate is rate-limited,
// so anonymous visitors cannot spend AI credits in a loop.
const BRIEF_TTL = 4 * 3600_000;
const briefCache = new Map<string, { at: number; brief: string }>();
const hits = new Map<string, number[]>();
let globalHits: number[] = [];
const limited = (ip: string) => {
  const now = Date.now(), win = 3600_000;
  const mine = (hits.get(ip) ?? []).filter((t) => now - t < win);
  globalHits = globalHits.filter((t) => now - t < win);
  if (mine.length >= 6 || globalHits.length >= 60) return true;
  mine.push(now); globalHits.push(now); hits.set(ip, mine);
  if (hits.size > 5000) hits.clear();
  return false;
};

const handler = async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const body = await req.json().catch(() => ({}));
    const snap = body?.snapshot;
    const focusTicker: string | undefined = body?.focusTicker;
    if (!snap || typeof snap.value !== "number" || !Array.isArray(snap.contributions)) {
      return new Response(JSON.stringify({ error: "snapshot is required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const cacheKey = JSON.stringify([
      Math.round(snap.value), focusTicker ?? "", body?.detailed === true,
      snap.contributions.slice(0, 8).map((c: any) => [String(c.ticker ?? "").slice(0, 12), Math.round(Number(c.changePct ?? 0))]),
    ]);
    const hit = briefCache.get(cacheKey);
    if (hit && Date.now() - hit.at < BRIEF_TTL) {
      return new Response(JSON.stringify({ brief: hit.brief }), { headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "public, max-age=14400" } });
    }
    const ip = (req.headers.get("cf-connecting-ip") ?? req.headers.get("x-forwarded-for") ?? "local").split(",")[0].trim();
    if (limited(ip)) {
      return new Response(JSON.stringify({ error: "Rate limit exceeded. Try again shortly." }), { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const LOVABLE_API_KEY = (await import("@/lib/server/ai-gateway")).aiGateway()?.apiKey;
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY is not configured");

    const lines = snap.contributions
      .slice(0, 8)
      .map(
        (c: any) =>
          `- ${c.ticker} (${c.name}): ${
            c.price != null ? `$${Number(c.price).toFixed(2)}` : "n/a"
          }, 24h ${Number(c.changePct ?? 0).toFixed(2)}%`,
      )
      .join("\n");

    const focus = focusTicker
      ? snap.contributions.find((c: any) => c.ticker === focusTicker)
      : null;
    const detailed: boolean = body?.detailed === true;

    const prompt = focus
      ? detailed
        ? `Saylor Index Protocol — detailed constituent research report
Focus ticker: ${focus.ticker} (${focus.name})
Live price: ${focus.price != null ? `$${Number(focus.price).toFixed(2)}` : "n/a"}
24h move: ${Number(focus.changePct ?? 0).toFixed(2)}%
Index weight: 16.67% (dollar-weighted basket of MSTR, STRC, STRD, STRK, STRF, BTC — equal $ at CIP Inception (May 1, 2026), buy-and-hold)
Index level: ${snap.value.toFixed(2)} (24h ${Number(snap.changePct ?? 0).toFixed(2)}%)

Other constituents (24h):
${lines}

Write a DETAILED institutional research report on **${focus.ticker}** in markdown (450–650 words, 6 sections):
**Executive summary** — 2-3 sentences: price, 24h move, role in the CIP basket, key takeaway.
**Instrument profile** — what ${focus.ticker} is (issuer, security type, payout structure if a preferred). Be precise about MSTR / STRC / STRD / STRK / STRF / BTC characteristics.
**Drivers** — 3-5 bullets on fundamental and structural drivers (capital structure, BTC beta, treasury policy, rate sensitivity, etc.). Use only the data given; do not fabricate news.
**Index contribution** — how ${focus.ticker}'s 24h move shaped the CIPX Index today (each leg ≈ 16.67%). Quote the math.
**Risk factors** — 3-4 bullets on the most material risks (BTC drawdown, dilution, refinancing, preferred-stack subordination, regulatory).
**What to watch** — 3-5 forward catalysts specific to ${focus.ticker} over the next 1-3 months.

Tone: institutional, neutral, dense, no hype, no disclaimers. Use bold labels. Always refer to the index inception as "CIP Inception" (never just "inception").`
        : `Saylor Index Protocol — constituent research
Focus ticker: ${focus.ticker} (${focus.name})
Live price: ${focus.price != null ? `$${Number(focus.price).toFixed(2)}` : "n/a"}
24h move: ${Number(focus.changePct ?? 0).toFixed(2)}%
Index weight: 16.67% (dollar-weighted basket of MSTR, STRC, STRD, STRK, STRF, BTC — equal $ at CIP Inception (May 1, 2026), buy-and-hold)
Index level: ${snap.value.toFixed(2)} (24h ${Number(snap.changePct ?? 0).toFixed(2)}%)

Other constituents (24h):
${lines}

Write a tight research brief on **${focus.ticker}** (≤200 words, markdown, 4 short sections):
**Snapshot** — one sentence on price, 24h move, role in the CIP basket.
**Drivers** — bullet list of 2-3 fundamental/structural drivers for this ticker (use only the data given; no fabricated news).
**Index contribution** — one bullet on how this ticker's move shaped the CIPX Index today (each leg is ~16.67%).
**What to watch** — bullet list of 2-3 forward catalysts specific to ${focus.ticker}.
Tone: institutional, neutral, no hype, no disclaimers. Always refer to the index inception as "CIP Inception" (never just "inception").`
      : `Saylor Index Protocol (CIP) — live performance brief
Index level: ${snap.value.toFixed(2)} (base 1,000 on CIP Inception (May 1, 2026))
Since CIP Inception return: ${typeof snap.inceptionPct === "number" ? snap.inceptionPct.toFixed(2) : ((snap.value / 1000 - 1) * 100).toFixed(2)}%
24h move: ${Number(snap.changePct ?? 0).toFixed(2)}%
Sentiment: ${snap.sentimentLabel ?? "n/a"} (score ${snap.sentimentScore ?? "n/a"}/100)

Basket model: dollar-weighted (equal $ at CIP Inception (May 1, 2026), buy-and-hold; each leg ≈ 16.67% at inception) of MSTR, STRC, STRD, STRK, STRF, BTC. Index value = 1,000 × (1/6) × Σ (priceᵢ,t / priceᵢ,May-1-2026). May 1, 2026 baselines — BTC 78,331.20 · MSTR 177.17 · STRK 79.69 · STRF 101.00 · STRC 99.86 · STRD 77.19. Pure price-based — no dividend accrual or rebalance alpha layered into the print.

Constituents (price · 24h · since CIP Inception vs May 1, 2026 baseline):
${snap.contributions
  .map(
    (c: any) =>
      `- ${c.ticker} (${c.name}): ${
        c.price != null ? `$${Number(c.price).toFixed(2)}` : "n/a"
      } · 24h ${Number(c.changePct ?? 0).toFixed(2)}% · since CIP Inception ${
        typeof c.inceptionPct === "number" ? c.inceptionPct.toFixed(2) + "%" : "n/a"
      }${c.baseline ? ` (baseline $${Number(c.baseline).toFixed(2)})` : ""}`,
  )
  .join("\n")}

Write a detailed institutional performance brief in markdown (320–420 words, 5 sections). Use ONLY the numbers above — never invent prices, news, or quotes. Quote exact figures.

**Performance pulse** — 2 sentences: index level, since CIP Inception return, 24h move, sentiment. State whether the basket is outperforming or lagging its CIP Inception baseline and by how much.
**Top contributors & detractors** — bullet list of the 3 biggest since CIP Inception contributors and 1-2 detractors. For each, cite the ticker's since CIP Inception % and 24h %, and explain its weighted impact on the index (each leg = 16.67%).
**BTC vs preferred-stack dynamics** — 2-3 sentences contrasting BTC and MSTR's direct beta with the preferred-stack (STRC/STRD/STRK/STRF) which model at 0.30× BTC sensitivity. Note dispersion across the four preferreds if material.
**Dollar-weighted construction** — 2 sentences on how the buy-and-hold equal-dollar allocation (vs a daily-rebalanced equal-weight basket) shapes today's index print: leg weights drift with relative performance, so since CIP Inception winners carry a larger share of today's value.
**What to watch** — 3 bullets on forward catalysts for MSTR / BTC / preferred complex over the next 1-3 months.

Tone: institutional, dense, neutral, no hype, no disclaimers. Bold section labels. Always refer to the index inception as "CIP Inception" (never just "inception").`;

    const res = await fetch(`${(await import("@/lib/server/ai-gateway")).aiGateway()?.baseURL}/chat/completions`, {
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

    if (!res.ok) {
      const t = await res.text();
      console.error("AI gateway error:", res.status, t);
      const status = res.status === 429 || res.status === 402 ? res.status : 500;
      return new Response(
        JSON.stringify({
          error:
            res.status === 429
              ? "Rate limit exceeded. Try again shortly."
              : res.status === 402
                ? "AI credits exhausted."
                : "AI service unavailable",
        }),
        { status, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const json = await res.json();
    const brief: string = json?.choices?.[0]?.message?.content ?? "";
    if (brief) { briefCache.set(cacheKey, { at: Date.now(), brief }); if (briefCache.size > 500) briefCache.delete(briefCache.keys().next().value); }

    return new Response(JSON.stringify({ brief }), {
      headers: {
        ...corsHeaders,
        "Content-Type": "application/json",
        "Cache-Control": "public, max-age=14400",
      },
    });
  } catch (e) {
    console.error("cip-index-brief error:", e);
    return new Response(
      JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
};
export default handler;

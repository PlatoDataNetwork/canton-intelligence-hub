// @ts-nocheck
// Returns 6 predefined research questions for a given ticker.
// Uses Lovable AI Gateway with structured tool calling for reliable JSON.

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

interface RequestBody {
  ticker: string;
  exchange?: string;
  name?: string;
}

const handler = async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const body = (await req.json()) as RequestBody;
    const ticker = (body.ticker || "").trim();
    if (!ticker) {
      return new Response(JSON.stringify({ error: "ticker is required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // CIP is a composite basket — return a randomized assortment of prompts
    // drawn from each underlying constituent (BTC, MSTR, STRC, STRD, STRK, STRF)
    // so analysts get coverage across the whole Strategy capital stack.
    if (ticker.toUpperCase() === "CIP") {
      const pool: { title: string; category: string }[] = [
        // BTC
        { title: "Analyze BTC, spot ETF flows versus on-chain holder accumulation?", category: "Fundamentals" },
        { title: "Analyze BTC, halving supply shock versus realized demand absorption?", category: "Catalysts" },
        { title: "Analyze BTC, macro liquidity beta versus gold safe-haven correlation?", category: "Macro" },
        { title: "Analyze BTC, miner sell pressure versus institutional treasury demand?", category: "Risk" },
        // MSTR — Strategy Inc
        { title: "Analyze MSTR, Bitcoin treasury NAV versus software operating cash flow?", category: "Fundamentals" },
        { title: "Analyze MSTR, mNAV premium versus historical premium range?", category: "Valuation" },
        { title: "Analyze MSTR, ATM equity issuance versus convertible note stack dilution?", category: "Risk" },
        { title: "Analyze MSTR, Strategy Inc BTC-per-share growth versus spot BTC price?", category: "Comparison" },
        { title: "Analyze MSTR, S&P 500 inclusion catalyst versus index-fund passive demand?", category: "Catalysts" },
        // STRC
        { title: "Analyze STRC, Stretch variable dividend versus front-end rate path?", category: "Macro" },
        { title: "Analyze STRC, monthly reset coupon versus MSTR ATM issuance cadence?", category: "Fundamentals" },
        // STRD
        { title: "Analyze STRD, Stride non-cumulative dividend versus STRK cumulative structure?", category: "Comparison" },
        { title: "Analyze STRD, perpetual call optionality versus blended yield trajectory?", category: "Valuation" },
        // STRK
        { title: "Analyze STRK, 0.1 MSTR conversion ratio versus current MSTR equity upside?", category: "Valuation" },
        { title: "Analyze STRK, 8% cumulative coupon versus MSTR common dividend absence?", category: "Comparison" },
        { title: "Analyze STRK, perpetual preferred duration risk versus rate cut catalyst?", category: "Risk" },
        // STRF
        { title: "Analyze STRF, Strife fixed 10% coupon versus STRK convertible optionality?", category: "Comparison" },
        { title: "Analyze STRF, senior preferred ranking versus STRC/STRD subordination?", category: "Fundamentals" },
        { title: "Analyze STRF, credit-spread sensitivity versus BTC collateral coverage?", category: "Risk" },
      ];
      // Shuffle and take 9 so each request feels fresh.
      const shuffled = pool.sort(() => Math.random() - 0.5).slice(0, 9);
      return new Response(JSON.stringify({ ticker, questions: shuffled }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const LOVABLE_API_KEY = (await import("@/lib/server/ai-gateway")).aiGateway()?.apiKey;
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY is not configured");

    const ctx = [
      `Ticker: ${ticker}`,
      body.exchange ? `Exchange: ${body.exchange}` : "",
      body.name ? `Description: ${body.name}` : "",
    ]
      .filter(Boolean)
      .join("\n");

    const aiResponse = await fetch(
      `${(await import("@/lib/server/ai-gateway")).aiGateway()?.baseURL}/chat/completions`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${LOVABLE_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: "google/gemini-3-flash-preview",
          messages: [
            {
              role: "system",
              content:
                "You generate sharp, analytical research prompts for an equity analyst workspace. EVERY prompt MUST follow the framing: 'Analyze <TICKER>, <specific dimension A> versus <specific dimension B>?' — i.e. an explicit comparison/tension between two concrete, ticker-specific dimensions (e.g. balance-sheet items, business segments, peers, macro drivers, catalysts, risks). Keep each prompt 8-16 words, end with '?'. Do NOT use vague verbs like 'compare' alone — always use the literal word 'versus' between the two dimensions. Mix categories across fundamentals, valuation, comparison, macro/policy, risk, and catalysts. Reference the ticker by symbol in every prompt. Example for MSTR: 'Analyze MSTR, Bitcoin holdings versus core enterprise software revenue?'. CANONICAL — when the ticker is STRK, treat it as: Strike (STRK), Strategy's convertible perpetual preferred stock, convertible into 0.1 shares of MSTR per share, 8% annual dividends paid quarterly, listed on Nasdaq. Prompts for STRK must reflect these specific facts (e.g. conversion ratio, 8% dividend, perpetual preferred structure, MSTR equity upside participation) and never describe STRK as anything else. CANONICAL — when the ticker is CIP, treat it as: the Saylor Index Protocol, a composite index basket tracking Strategy's full capital stack — BTC, MSTR common, and the STRC / STRD / STRK / STRF preferred series — designed to express Bitcoin treasury exposure through a single weighted vehicle. Prompts for CIP must compare basket-level dynamics: constituent weighting and rebalancing, BTC NAV versus MSTR equity premium, preferred-stock yield stack versus common-equity beta, oracle/on-chain composition versus off-chain market pricing, governance/voting dynamics versus index drift, and CIP composite performance versus individual constituents or BTC alone. Never describe CIP as a single stock or token.",
            },
            {
              role: "user",
              content: `Generate 9 'versus'-style research prompts for the following security. Every prompt must start with 'Analyze ${ticker},' and contain the word 'versus'.\n\n${ctx}`,
            },
          ],
          tools: [
            {
              type: "function",
              function: {
                name: "return_questions",
                description: "Return exactly 9 research prompt cards.",
                parameters: {
                  type: "object",
                  properties: {
                    questions: {
                      type: "array",
                      minItems: 9,
                      maxItems: 9,
                      items: {
                        type: "object",
                        properties: {
                          title: { type: "string" },
                          category: {
                            type: "string",
                            enum: [
                              "Fundamentals",
                              "Valuation",
                              "Comparison",
                              "Macro",
                              "Risk",
                              "Catalysts",
                            ],
                          },
                        },
                        required: ["title", "category"],
                        additionalProperties: false,
                      },
                    },
                  },
                  required: ["questions"],
                  additionalProperties: false,
                },
              },
            },
          ],
          tool_choice: {
            type: "function",
            function: { name: "return_questions" },
          },
        }),
      },
    );

    if (!aiResponse.ok) {
      if (aiResponse.status === 429) {
        return new Response(
          JSON.stringify({ error: "Rate limit exceeded. Try again shortly." }),
          { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }
      if (aiResponse.status === 402) {
        return new Response(
          JSON.stringify({ error: "AI credits exhausted. Add funds to continue." }),
          { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }
      const t = await aiResponse.text();
      console.error("AI gateway error:", aiResponse.status, t);
      return new Response(JSON.stringify({ error: "AI service unavailable" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const data = await aiResponse.json();
    const toolCall =
      data?.choices?.[0]?.message?.tool_calls?.[0]?.function?.arguments;
    let questions: { title: string; category: string }[] = [];
    if (toolCall) {
      try {
        const parsed = JSON.parse(toolCall);
        if (Array.isArray(parsed?.questions)) questions = parsed.questions;
      } catch (err) {
        console.error("tool args parse error:", err, toolCall);
      }
    }

    if (questions.length === 0) {
      // Safety fallback so UI never shows an empty grid.
      if (ticker.toUpperCase() === "CIP") {
        questions = [
          { title: `Analyze CIP, BTC NAV weighting versus MSTR equity premium contribution?`, category: "Fundamentals" },
          { title: `Analyze CIP, composite basket value versus sum-of-parts constituent pricing?`, category: "Valuation" },
          { title: `Analyze CIP, blended preferred yield stack versus MSTR common equity beta?`, category: "Comparison" },
          { title: `Analyze CIP, Bitcoin price sensitivity versus interest-rate impact on preferreds?`, category: "Macro" },
          { title: `Analyze CIP, oracle composition drift versus off-chain rebalancing latency?`, category: "Risk" },
          { title: `Analyze CIP, Strategy treasury accumulation versus index reconstitution cadence?`, category: "Catalysts" },
          { title: `Analyze CIP, STRC/STRD/STRK/STRF weighting versus MSTR common weighting?`, category: "Fundamentals" },
          { title: `Analyze CIP, composite performance versus holding BTC alone?`, category: "Comparison" },
          { title: `Analyze CIP, governance voting weight versus on-chain attestation cadence?`, category: "Risk" },
        ];
      } else {
        questions = [
          { title: `Analyze ${ticker}, balance sheet strength versus operating cash flow?`, category: "Fundamentals" },
          { title: `Analyze ${ticker}, current market price versus intrinsic DCF value?`, category: "Valuation" },
          { title: `Analyze ${ticker}, growth profile versus closest sector peers?`, category: "Comparison" },
          { title: `Analyze ${ticker}, interest rate sensitivity versus inflation exposure?`, category: "Macro" },
          { title: `Analyze ${ticker}, regulatory risk versus competitive moat durability?`, category: "Risk" },
          { title: `Analyze ${ticker}, recent earnings catalysts versus forward guidance?`, category: "Catalysts" },
          { title: `Analyze ${ticker}, gross margin trajectory versus operating leverage?`, category: "Fundamentals" },
          { title: `Analyze ${ticker}, forward P/E versus historical valuation range?`, category: "Valuation" },
          { title: `Analyze ${ticker}, insider ownership versus institutional positioning?`, category: "Risk" },
        ];
      }
    }

    return new Response(JSON.stringify({ ticker, questions }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("symbol-questions error:", e);
    return new Response(
      JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
};
export default handler;

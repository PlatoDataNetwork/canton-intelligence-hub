// @ts-nocheck
// article-summary — fetches the linked article, strips HTML, and asks
// OpenAI for a tight summary + CIP-flavored analysis. Used by the
// "Ask CIP" drawer on /feed and /community.
import { assertPublicHost, fetchPublicPage } from "./safe-host";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
};

const decodeEntities = (s: string) =>
  s
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#(\d+);/g, (_m, n) => String.fromCharCode(parseInt(n, 10)))
    .replace(/&#x([0-9a-f]+);/gi, (_m, n) => String.fromCharCode(parseInt(n, 16)));

const stripHtml = (html: string) =>
  decodeEntities(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
      .replace(/<header[\s\S]*?<\/header>/gi, " ")
      .replace(/<footer[\s\S]*?<\/footer>/gi, " ")
      .replace(/<nav[\s\S]*?<\/nav>/gi, " ")
      .replace(/<[^>]+>/g, " "),
  )
    .replace(/\s+/g, " ")
    .trim();

// Best-effort full-title extraction: prefers og:title / twitter:title / first
// <h1>, falls back to <title>. Returns "" if nothing usable.
const extractTitle = (html: string): string => {
  const pick = (re: RegExp): string | null => {
    const m = html.match(re);
    return m?.[1] ? decodeEntities(m[1]).trim() : null;
  };
  const og = pick(
    /<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i,
  );
  if (og) return og;
  const tw = pick(
    /<meta[^>]+name=["']twitter:title["'][^>]+content=["']([^"']+)["']/i,
  );
  if (tw) return tw;
  const h1 = pick(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
  if (h1) return decodeEntities(h1.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
  const t = pick(/<title[^>]*>([\s\S]*?)<\/title>/i);
  if (t) return t.replace(/\s+/g, " ");
  return "";
};

async function isKnownArticle(url: string): Promise<boolean> {
  const base = (process.env["SUPABASE_URL"] ?? import.meta.env["VITE_SUPABASE_URL"])?.replace(/\/+$/, "");
  const key = process.env["SUPABASE_ANON_KEY"] ?? import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"];
  if (!base || !key) return false;
  const enc = encodeURIComponent(url);
  for (const table of ["feed_items", "intelligence_feed"]) {
    try {
      const r = await fetch(`${base}/rest/v1/${table}?select=url&url=eq.${enc}&limit=1`, { headers: { apikey: key } });
      if (r.ok && ((await r.json()) as unknown[]).length) return true;
    } catch { /* try next */ }
  }
  return false;
}

async function assertSafeUrl(raw: string): Promise<URL> {
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    throw new Error("invalid url");
  }
  // Only fetch articles that already appear in the app's own feeds.
  if (!(await isKnownArticle(u.toString()) || await isKnownArticle(raw))) throw new Error("unknown article");
  await assertPublicHost(u);
  return u;
}

const handler = async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS")
    return new Response(null, { headers: corsHeaders });

  try {
    const { url, title, snippet, topic, author } = await req.json();
    if (!url || typeof url !== "string") {
      return new Response(JSON.stringify({ error: "url is required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    let safeUrl: URL;
    try {
      safeUrl = await assertSafeUrl(url);
    } catch (e) {
      return new Response(
        JSON.stringify({ error: `url rejected: ${(e as Error).message}` }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // Best-effort fetch. Most news sites return server-rendered HTML.
    let articleText = "";
    let extractedTitle = "";
    try {
      const r = await fetchPublicPage(safeUrl, {
        "User-Agent":
          "Mozilla/5.0 (compatible; SIPBot/1.0; +https://saylorindexprotocol.com)",
        Accept: "text/html,application/xhtml+xml",
      });
      if (r.ok) {
        const html = await r.text();
        extractedTitle = extractTitle(html);
        articleText = stripHtml(html).slice(0, 12_000);
      }
    } catch (e) {
      console.warn("article fetch failed", e);
    }

    const aiKey = (await import("@/lib/server/ai-gateway")).aiGateway()?.apiKey;
    if (!aiKey) {
      return new Response(
        JSON.stringify({ error: "OPENAI_API_KEY not configured" }),
        {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    const sourceBlock = articleText
      ? `Article body (extracted, may include navigation noise):\n${articleText}`
      : `No article body could be fetched. Use the title and excerpt below.`;

    const userPrompt = `Title: ${extractedTitle || title || ""}
Source: ${author ?? ""}
URL: ${url}
Topic: ${topic ?? ""}
Excerpt: ${snippet ?? ""}

${sourceBlock}

Tasks:
1. Produce a Markdown brief with two sections:

## Summary
3-5 tight bullet points covering the key facts.

## CIP Analysis
2-4 bullets explaining what this means for the Saylor Index Protocol basket
(MSTR / STRC / STRD / STRK / STRF / Bitcoin), including any read-through to
the CIP token price or sentiment. Be concrete; no fluff.

2. Score the article's sentiment FOR THE CIP BASKET using the
   "article_sentiment" tool. Apply this rubric:

   • score: integer from -100 (extremely bearish for the CIP basket) to
     +100 (extremely bullish). 0 = neutral / mixed.
     Weighting:
       - 40% factual catalysts (treasury buys/sells, dilution, issuance,
         regulatory, lawsuits, debt maturities, ETF/index inclusion, BTC
         price action affecting MSTR NAV premium).
       - 30% forward read-through to the CIP constituents (MSTR, STRC,
         STRD, STRK, STRF, BTC) — magnitude and directness.
       - 20% tone & framing (bullish / bearish language, hedges, FUD).
       - 10% source credibility & specificity (named sources, hard numbers
         vs. speculation).
   • label: one of "Very Bullish" (≥60), "Bullish" (25..59),
     "Mildly Bullish" (5..24), "Neutral" (-4..4),
     "Mildly Bearish" (-5..-24), "Bearish" (-25..-59),
     "Very Bearish" (≤-60). Must match the score band.
   • confidence: 0-100. Lower when the body couldn't be fetched, the piece
     is opinion-heavy, or the read-through to CIP is indirect.
   • positive_drivers: up to 3 short phrases (≤8 words) listing the
     bullish factors found.
   • negative_drivers: up to 3 short phrases (≤8 words) listing the
     bearish factors found.
   • rationale: one sentence (≤220 chars) explaining the score.

   If the article is unrelated to the CIP basket, return score 0,
   label "Neutral", confidence ≤30, and say so in the rationale.`;

    const aiResp = await (await import("@/lib/server/ai-gateway")).aiChat(aiKey, {
          messages: [
            {
              role: "system",
              content:
                "You are CIP Analyst, an AI focused on the Saylor Index Protocol (a Bitcoin-Strategy basket: MSTR, STRC, STRD, STRK, STRF, BTC). Be precise, calm, and source-grounded. Do not invent prices. If the article doesn't cover something, say so. Always (a) write the Markdown brief in the assistant message AND (b) call the article_sentiment tool exactly once.",
            },
            { role: "user", content: userPrompt },
          ],
          tools: [
            {
              type: "function",
              function: {
                name: "article_sentiment",
                description:
                  "Structured sentiment score for the CIP basket based on the article.",
                parameters: {
                  type: "object",
                  properties: {
                    score: {
                      type: "integer",
                      minimum: -100,
                      maximum: 100,
                      description: "Sentiment score from -100 to +100.",
                    },
                    label: {
                      type: "string",
                      enum: [
                        "Very Bearish",
                        "Bearish",
                        "Mildly Bearish",
                        "Neutral",
                        "Mildly Bullish",
                        "Bullish",
                        "Very Bullish",
                      ],
                    },
                    confidence: {
                      type: "integer",
                      minimum: 0,
                      maximum: 100,
                    },
                    positive_drivers: {
                      type: "array",
                      items: { type: "string" },
                      maxItems: 3,
                    },
                    negative_drivers: {
                      type: "array",
                      items: { type: "string" },
                      maxItems: 3,
                    },
                    rationale: { type: "string", maxLength: 240 },
                  },
                  required: [
                    "score",
                    "label",
                    "confidence",
                    "positive_drivers",
                    "negative_drivers",
                    "rationale",
                  ],
                  additionalProperties: false,
                },
              },
            },
          ],
        });

    if (!aiResp.ok) {
      if (aiResp.status === 429)
        return new Response(
          JSON.stringify({ error: "Rate limited, please try again shortly." }),
          {
            status: 429,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          },
        );
      if (aiResp.status === 402)
        return new Response(
          JSON.stringify({
            error: "AI credits exhausted — add funds in Lovable Cloud.",
          }),
          {
            status: 402,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          },
        );
      const t = await aiResp.text();
      console.error("AI gateway error", aiResp.status, t);
      return new Response(JSON.stringify({ error: "AI gateway error" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const data = await aiResp.json();
    const msg = data?.choices?.[0]?.message;
    let content: string = msg?.content ?? "No response.";

    // Some models emit the article_sentiment tool call as literal text in the
    // markdown body instead of (or in addition to) using the tool channel.
    // Scrub any such payload so it never renders in the Ask CIP drawer.
    // Handles both `article_sentiment(...)` and JSON-like blobs, including
    // multi-line arguments with nested brackets.
    const stripSentimentBlob = (s: string): string => {
      let out = s;
      // Function-call form: article_sentiment( ... ) — balanced-paren aware.
      for (;;) {
        const start = out.search(/article_sentiment\s*\(/i);
        if (start === -1) break;
        const openIdx = out.indexOf("(", start);
        let depth = 0;
        let end = -1;
        for (let i = openIdx; i < out.length; i++) {
          const ch = out[i];
          if (ch === "(") depth++;
          else if (ch === ")") {
            depth--;
            if (depth === 0) { end = i; break; }
          }
        }
        if (end === -1) { out = out.slice(0, start); break; }
        out = out.slice(0, start) + out.slice(end + 1);
      }
      // Fenced code blocks that just contain the tool call.
      out = out.replace(
        /```[a-z]*\s*article_sentiment[\s\S]*?```/gi,
        "",
      );
      // Stray key:value dumps like `"positive_drivers": [...]` on their own.
      out = out.replace(
        /^\s*"?(score|label|confidence|positive_drivers|negative_drivers|rationale)"?\s*[:=][^\n]*\n?/gim,
        "",
      );
      return out.replace(/\n{3,}/g, "\n\n").trim();
    };
    content = stripSentimentBlob(content);


    // Parse sentiment from the tool call (with safe fallbacks).
    let sentiment: {
      score: number;
      label: string;
      confidence: number;
      positive_drivers: string[];
      negative_drivers: string[];
      rationale: string;
    } | null = null;
    try {
      const call = msg?.tool_calls?.find(
        (c: { function?: { name?: string } }) =>
          c?.function?.name === "article_sentiment",
      );
      if (call?.function?.arguments) {
        const parsed = JSON.parse(call.function.arguments);
        sentiment = {
          score: Math.max(-100, Math.min(100, Math.round(parsed.score ?? 0))),
          label: String(parsed.label ?? "Neutral"),
          confidence: Math.max(
            0,
            Math.min(100, Math.round(parsed.confidence ?? 0)),
          ),
          positive_drivers: Array.isArray(parsed.positive_drivers)
            ? parsed.positive_drivers.slice(0, 3).map(String)
            : [],
          negative_drivers: Array.isArray(parsed.negative_drivers)
            ? parsed.negative_drivers.slice(0, 3).map(String)
            : [],
          rationale: String(parsed.rationale ?? ""),
        };
      }
    } catch (e) {
      console.warn("sentiment parse failed", e);
    }


    return new Response(
      JSON.stringify({
        markdown: content,
        extractedTitle,
        scraped: articleText.length > 0,
        chars: articleText.length,
        sentiment,
      }),

      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  } catch (e) {
    console.error("article-summary error", e);
    return new Response(
      JSON.stringify({
        error: e instanceof Error ? e.message : "Unknown error",
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  }
};
export default handler;

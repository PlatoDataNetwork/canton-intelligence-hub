// @ts-nocheck

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const handler = async (req: Request): Promise<Response> => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const { comments } = await req.json();
    if (!Array.isArray(comments) || comments.length === 0) {
      return new Response(JSON.stringify({ error: "comments array is required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const LOVABLE_API_KEY = (await import("@/lib/server/ai-gateway")).aiGateway()?.apiKey;
    if (!LOVABLE_API_KEY) throw new Error("LOVABLE_API_KEY is not configured");

    const trimmed = comments.slice(-50).map((c: string) => String(c).slice(0, 500));

    const response = await fetch(`${(await import("@/lib/server/ai-gateway")).aiGateway()?.baseURL}/chat/completions`, {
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
              "You analyze community sentiment about Michael Saylor running for U.S. President with a Bitcoin/digital-asset platform. Return STRICT JSON only.",
          },
          {
            role: "user",
            content: `Analyze these ${trimmed.length} community comments. Return JSON with shape: {"positive": number, "neutral": number, "negative": number, "summary": string (2-3 sentences), "themes": string[] (3-5 short phrases)}. Counts must sum to ${trimmed.length}.\n\nComments:\n${trimmed.map((c, i) => `${i + 1}. ${c}`).join("\n")}`,
          },
        ],
        response_format: { type: "json_object" },
      }),
    });

    if (!response.ok) {
      const t = await response.text();
      console.error("AI gateway error:", response.status, t);
      return new Response(JSON.stringify({ error: "AI service unavailable" }), {
        status: response.status === 429 || response.status === 402 ? response.status : 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content ?? "{}";
    let parsed;
    try {
      parsed = JSON.parse(content);
    } catch {
      parsed = { positive: 0, neutral: trimmed.length, negative: 0, summary: content, themes: [] };
    }

    return new Response(JSON.stringify(parsed), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (e) {
    console.error("sentiment error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
};
export default handler;

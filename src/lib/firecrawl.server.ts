// Firecrawl endpoint resolver: prefers the gateway-backed connection (FIRECRAWL_API_KEY_1),
// falls back to the older direct-API key (FIRECRAWL_API_KEY).
export function firecrawlRequest(path: string): { url: string; headers: Record<string, string> } | null {
  const gw = process.env["FIRECRAWL_API_KEY_1"];
  const lov = process.env["LOVABLE_API_KEY"];
  if (gw && lov) {
    return {
      url: `https://connector-gateway.lovable.dev/firecrawl/v2/${path}`,
      headers: { Authorization: `Bearer ${lov}`, "X-Connection-Api-Key": gw, "Content-Type": "application/json" },
    };
  }
  const direct = process.env["FIRECRAWL_API_KEY"];
  if (direct) {
    return { url: `https://api.firecrawl.dev/v2/${path}`, headers: { Authorization: `Bearer ${direct}`, "Content-Type": "application/json" } };
  }
  return null;
}

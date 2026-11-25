/** Fixed-host CoinGecko reads with a single bounded plan correction.
 * Store only a settled plan hint across requests, never pending fetches. */
let plan: "demo" | "pro" = "demo";

export async function fetchCoinGecko(path: string, timeoutMs = 15_000): Promise<Response> {
  const key = process.env["COINGECKO_API_KEY"];
  const signal = AbortSignal.timeout(timeoutMs);
  const read = (mode: "demo" | "pro") => {
    const headers: Record<string, string> = { accept: "application/json", "user-agent": "Mozilla/5.0 (compatible; CantonSignals/1.0)" };
    if (key) headers[mode === "pro" ? "x-cg-pro-api-key" : "x-cg-demo-api-key"] = key;
    return fetch(`https://${mode === "pro" ? "pro-api" : "api"}.coingecko.com/api/v3${path}`, { headers, signal });
  };
  const mode = key ? plan : "demo";
  const response = await read(mode);
  if (response.ok || !key || response.status !== 400) return response;
  const body = await response.clone().json().catch(() => null) as { error_code?: number } | null;
  const corrected = mode === "demo" && body?.error_code === 10010 ? "pro"
    : mode === "pro" && body?.error_code === 10011 ? "demo" : null;
  if (!corrected) return response;
  const retried = await read(corrected);
  if (retried.ok) plan = corrected;
  return retried;
}
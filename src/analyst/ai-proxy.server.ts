/** Secret-authenticated relay for the Analyst's existing Chat Completions transport. */
const GATEWAY = "https://ai.gateway.lovable.dev/v1";
const MAX_BYTES = 256 * 1024;

function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let difference = 0;
  for (let i = 0; i < a.length; i++) difference |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return difference === 0;
}

const error = (status: number, message: string) =>
  Response.json({ error: { message } }, { status, headers: { "cache-control": "no-store" } });

export async function handleAiProxy(request: Request, splat: string): Promise<Response> {
  const secret = process.env["AI_PROXY_SECRET"]?.trim();
  const key = process.env["LOVABLE_API_KEY"]?.trim();
  if (!secret || !key) return error(501, "AI proxy is not configured on this host.");
  if (!safeEqual(request.headers.get("X-AI-Proxy-Secret")?.trim() ?? "", secret))
    return error(401, "Unauthorized");

  const path = splat.replace(/^\/+/, "");
  if (path !== "chat/completions" && path !== "models") return error(404, "Not found");
  if (request.method !== (path === "models" ? "GET" : "POST"))
    return error(405, "Method not allowed");

  let body: string | undefined;
  if (request.method === "POST") {
    if (!request.headers.get("content-type")?.includes("application/json"))
      return error(415, "Body must be JSON.");
    const reader = request.body?.getReader();
    if (!reader) return error(400, "Body must be JSON.");
    const chunks: Uint8Array[] = [];
    let size = 0;
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      size += chunk.value.byteLength;
      if (size > MAX_BYTES) {
        await reader.cancel();
        return error(413, "AI proxy request is too large.");
      }
      chunks.push(chunk.value);
    }
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
    body = new TextDecoder().decode(bytes);
    try {
      const value = JSON.parse(body);
      if (!value || typeof value !== "object" || Array.isArray(value))
        return error(400, "Body must be a JSON object.");
    } catch { return error(400, "Body must be JSON."); }
  }

  const headers = new Headers({
    "Lovable-API-Key": key,
    "content-type": "application/json",
    "X-Lovable-AIG-SDK": "vercel-ai-sdk",
  });
  const runId = request.headers.get("X-Lovable-AIG-Run-ID");
  if (runId) headers.set("X-Lovable-AIG-Run-ID", runId);
  try {
    const upstream = await fetch(`${GATEWAY}/${path}`, {
      method: request.method, headers, body: body ?? null, signal: request.signal, redirect: "manual", // workerd rejects "error"
    });
    const output = new Headers({
      "content-type": upstream.headers.get("content-type") ?? "application/json",
      "cache-control": "no-store, no-transform",
    });
    upstream.headers.forEach((value, name) => {
      if (name.startsWith("x-lovable-aig-")) output.set(name, value);
    });
    const retryAfter = upstream.headers.get("retry-after");
    if (retryAfter) output.set("retry-after", retryAfter);
    return new Response(upstream.body, { status: upstream.status, headers: output });
  } catch {
    return error(request.signal.aborted ? 499 : 502,
      request.signal.aborted ? "Request stopped." : "Lovable AI could not be reached.");
  }
}
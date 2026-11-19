
export function validProxyToken(provided: string | null, expected: string | undefined): boolean {
  if (!provided || !expected) return false;
  const a = new TextEncoder().encode(provided);
  const b = new TextEncoder().encode(expected);
  if (a.byteLength !== b.byteLength) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= (a[i] ?? 0) ^ (b[i] ?? 0);
  return r === 0;
}

export async function forwardAgent(request: Request): Promise<Response | null> {
  const url = process.env["AI_PROXY_URL"];
  if (!url) return null;
  const token = process.env["AI_PROXY_SECRET"];
  if (!token) return Response.json({ error: "The Agent proxy connection is not configured." }, { status: 503 });
  const target = new URL(url);
  if (target.protocol !== "https:" || target.origin === new URL(request.url).origin)
    return Response.json({ error: "The Agent proxy address is invalid." }, { status: 503 });
  const response = await fetch(target, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-AI-Proxy-Secret": token },
    body: await request.text(),
    signal: request.signal,
    redirect: "error",
  });
  const headers = new Headers({ "Content-Type": response.headers.get("Content-Type") || "application/json", "Cache-Control": "no-store, no-transform" });
  return new Response(response.body, { status: response.status, headers });
}
// When this host has no Lovable AI key (external deployments), run the agent through the configured
// proxy and replay its event stream, so callers like /api/public/chat behave the same everywhere.
export async function runAgentProxied(
  turns: { role: "user" | "assistant"; content: string }[],
  emit: (e: any) => void,
  signal?: AbortSignal,
): Promise<boolean> {
  const url = process.env["AI_PROXY_URL"];
  const token = process.env["AI_PROXY_SECRET"];
  if (process.env["LOVABLE_API_KEY"] || !url || !token) return false;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-AI-Proxy-Secret": token },
    body: JSON.stringify({ messages: turns }),
    signal: signal ?? null,
    redirect: "error",
  });
  if (!res.ok || !res.body) {
    emit({ type: "error", message: "The assistant could not answer just now. Please try again." });
    return true;
  }
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let i;
    while ((i = buf.indexOf("\n\n")) >= 0) {
      const chunk = buf.slice(0, i);
      buf = buf.slice(i + 2);
      for (const line of chunk.split("\n")) {
        if (!line.startsWith("data:")) continue;
        try {
          emit(JSON.parse(line.slice(5).trim()));
        } catch {
          /* skip malformed */
        }
      }
    }
  }
  return true;
}

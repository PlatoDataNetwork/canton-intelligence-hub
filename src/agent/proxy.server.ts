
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
import { createFileRoute } from '@tanstack/react-router'
import { createFileRoute } from "@tanstack/react-start/server";

/* AI proxy for externally hosted copies (e.g. Vercel).
   Callers must send `Authorization: Bearer <AI_PROXY_SECRET>`.
   Forwards /api/public/ai-proxy/<path> to the AI gateway /v1/<path>. */
const GATEWAY = "https://ai.gateway.lovable.dev/v1";

function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
  "Access-Control-Allow-Headers": "Authorization, Content-Type",
};

async function handle({ request, params }: { request: Request; params: { _splat?: string } }) {
  const secret = process.env.AI_PROXY_SECRET;
  const key = process.env.LOVABLE_API_KEY;
  if (!secret || !key) return new Response("Proxy not configured", { status: 503, headers: cors });
  const auth = request.headers.get("authorization") || "";
  const token = auth.replace(/^Bearer\s+/i, "");
  if (!token || !safeEqual(token, secret)) return new Response("Unauthorized", { status: 401, headers: cors });

  const path = (params._splat || "").replace(/^\/+/, "");
  if (!/^[a-z0-9/_-]+$/i.test(path)) return new Response("Bad path", { status: 400, headers: cors });
  const upstream = await fetch(`${GATEWAY}/${path}`, {
    method: request.method,
    headers: {
      "Content-Type": request.headers.get("content-type") || "application/json",
      Authorization: `Bearer ${key}`,
      "Lovable-API-Key": key,
    },
    body: request.method === "GET" ? undefined : await request.text(),
  });
  const headers = new Headers(cors);
  headers.set("Content-Type", upstream.headers.get("content-type") || "application/json");
  return new Response(upstream.body, { status: upstream.status, headers });
}

export const Route = createFileRoute("/api/public/ai-proxy/$")({
  server: {
    handlers: {
      OPTIONS: () => new Response(null, { status: 204, headers: cors }),
      GET: handle,
      POST: handle,
    },
  },
});

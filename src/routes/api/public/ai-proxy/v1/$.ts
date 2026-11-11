/**
 * /api/public/ai-proxy/v1/* — the AI proxy a keyless deployment (Vercel) uses for /analyst.
 *
 * Vercel sets AI_PROXY_URL=https://<this app>/api/public/ai-proxy and AI_PROXY_SECRET; the client in
 * `src/analyst/ai-gateway.server.ts` then calls `${AI_PROXY_URL}/v1/...` with `X-AI-Proxy-Secret`.
 * This route checks that secret, then forwards to the Lovable AI Gateway with this app's own key.
 * Public prefix because the caller is a server, not a signed-in reader — the secret is the auth.
 */
import { createFileRoute } from "@tanstack/react-router";

async function handle(request: Request, splat: string) {
  const { handleAiProxy } = await import("@/analyst/ai-proxy.server");
  return handleAiProxy(request, splat);
}

export const Route = createFileRoute("/api/public/ai-proxy/v1/$")({
  server: {
    handlers: {
      POST: ({ request, params }) => handle(request, params._splat ?? ""),
      GET: ({ request, params }) => handle(request, params._splat ?? ""),
    },
  },
});

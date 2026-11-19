/* Where server code reaches Lovable AI. On Lovable the key is present and calls go straight to the gateway;
   on external hosts (e.g. canton.w3ai.io on Vercel) there is no key, so calls go through this project's
   authenticated /api/public/ai-proxy, located from AI_PROXY_URL. Read only inside handlers. */
export function aiGateway(): { baseURL: string; apiKey: string } | null {
  const key = process.env["LOVABLE_API_KEY"];
  if (key) return { baseURL: "https://ai.gateway.lovable.dev/v1", apiKey: key };
  const proxy = process.env["AI_PROXY_URL"];
  const secret = process.env["AI_PROXY_SECRET"];
  if (!proxy || !secret) return null;
  try {
    return { baseURL: `${new URL(proxy).origin}/api/public/ai-proxy`, apiKey: secret };
  } catch {
    return null;
  }
}

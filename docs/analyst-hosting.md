# Analyst on Lovable and Vercel

The Analyst keeps its existing model and streams cited answers through Lovable AI Gateway.
The AI key and proxy secret are server-only; never prefix either with `VITE_`.

## Lovable relay

- `LOVABLE_API_KEY`: managed Lovable key, already configured.
- `AI_PROXY_SECRET`: saved through the secure form. Use the same value on Vercel.
- Leave `AI_PROXY_URL` unset here: this host uses its direct key.
- Publish this version before testing the relay from Vercel. The currently published version
  returned 404 for the relay on November 9, 2026; preview changes do not update production.

## Vercel application

Set these in the FGC Vercel project's **Settings → Environment Variables**, for each deployment
environment that needs Analyst:

| Name | Value / purpose |
| --- | --- |
| `AI_PROXY_URL` | `https://infiniti-hello-world.lovable.app/api/public/ai-proxy` |
| `AI_PROXY_SECRET` | The same value copied from the secure Lovable form |
| `YOU_API_KEY` | Optional You.com Search key, for live web results |

Do not add `/v1` to the proxy URL. If a direct `LOVABLE_API_KEY` (or its existing fleet aliases)
is set on Vercel, the direct key takes precedence; remove it in Vercel if proxy mode is intended.
Lovable secret configuration does **not** configure Vercel environment variables.

Keep the existing `SITE_PASSWORD`, `SESSION_SECRET`, Cloud data variables, and site gate unchanged.
The relay is hosted on Lovable, not the gated Vercel domain. No Vercel password-gate exemptions are
needed. Redeploy Vercel after changing environment variables.

## Verification

1. Publish the Lovable version; confirm unauthenticated relay requests return JSON 401, not HTML.
2. From a server with the shared secret, GET `<AI_PROXY_URL>/v1/models`; expect JSON 200.
3. Unlock the Vercel dashboard normally, open `/analyst`, ask a question and confirm a streamed
   answer with numbered filing sources. Ask a follow-up and reload to check browser-saved history.
4. Check Lovable AI request logs for the matching request. Do not log request headers or secrets.

The relay accepts only GET `models` and POST `chat/completions`, validates JSON, caps request bodies
at 256 KiB, propagates Stop, and preserves upstream status/error bodies and streaming headers.
It is not an open proxy. The Analyst remains reachable by dashboard viewers and uses workspace AI
credits. Live web search is separate and remains unavailable without the You.com key.

The existing Analyst model is listed but deprecated, with catalog expiry November 19, 2026.
This hosting change preserves it; any model upgrade is a separate owner decision.
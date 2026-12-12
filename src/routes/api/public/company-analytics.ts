import { createFileRoute } from "@tanstack/react-router";
import { getRequestIP } from "@tanstack/react-start/server";
import { z } from "zod";
import { recordCompanyEvent } from "@/company-analytics/attribution.server";

const payloadSchema = z.object({
  consent: z.literal(true),
  eventId: z.uuid(),
  sessionId: z.uuid(),
  type: z.enum(["page_view", "download", "outbound_click"]),
  path: z.string().min(1).max(240).regex(/^\/[^?#]*$/),
  target: z.string().max(300).optional(),
  referrerHost: z.string().max(255).regex(/^[a-z0-9.-]+(?::\d+)?$/i).optional(),
  utmSource: z.string().max(100).optional(),
  utmMedium: z.string().max(100).optional(),
  utmCampaign: z.string().max(100).optional(),
}).strict();

function sameOrigin(request: Request): boolean {
  try {
    const origin = request.headers.get("origin");
    const fetchSite = request.headers.get("sec-fetch-site");
    return !!origin && new URL(origin).host === new URL(request.url).host && (!fetchSite || fetchSite === "same-origin" || fetchSite === "none");
  } catch {
    return false;
  }
}

function reply(status: number, accepted: boolean) {
  return Response.json({ accepted }, { status, headers: { "Cache-Control": "no-store" } });
}

export const Route = createFileRoute("/api/public/company-analytics")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        if (!sameOrigin(request)) return reply(403, false);
        if (Number(request.headers.get("content-length") ?? 0) > 4096) return reply(413, false);
        let parsed: z.infer<typeof payloadSchema>;
        try {
          parsed = payloadSchema.parse(await request.json());
        } catch {
          return reply(400, false);
        }
        const hostname = new URL(request.url).hostname;
        const ip = getRequestIP({ xForwardedFor: true }) ?? (hostname === "localhost" || hostname === "127.0.0.1" ? "127.0.0.1" : undefined);
        if (!ip) return reply(400, false);
        try {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const result = await recordCompanyEvent(supabaseAdmin, ip, {
            eventId: parsed.eventId,
            sessionId: parsed.sessionId,
            type: parsed.type,
            path: parsed.path,
            ...(parsed.target ? { target: parsed.target } : {}),
            ...(parsed.referrerHost ? { referrerHost: parsed.referrerHost } : {}),
            ...(parsed.utmSource ? { utmSource: parsed.utmSource } : {}),
            ...(parsed.utmMedium ? { utmMedium: parsed.utmMedium } : {}),
            ...(parsed.utmCampaign ? { utmCampaign: parsed.utmCampaign } : {}),
          }, new URL(request.url).origin);
          if (result.status === 204) return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
          return reply(result.status, result.status === 202);
        } catch {
          return reply(500, false);
        }
      },
    },
  },
});

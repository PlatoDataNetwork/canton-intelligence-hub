import { createFileRoute } from "@tanstack/react-router";
import { SIP_FUNCTIONS } from "@/sip/server";

// Public read-only data services used by the CIP pages (quotes, charts, media, AI briefs).
async function run(request: Request, fn: string) {
  const load = SIP_FUNCTIONS[fn];
  if (!load) return new Response(JSON.stringify({ error: "Unknown service" }), { status: 404, headers: { "Content-Type": "application/json" } });
  const mod = await load();
  return mod.default(request);
}

export const Route = createFileRoute("/api/public/sip/$fn")({
  server: {
    handlers: {
      GET: ({ request, params }) => run(request, params.fn),
      POST: ({ request, params }) => run(request, params.fn),
      OPTIONS: ({ request, params }) => run(request, params.fn),
    },
  },
});

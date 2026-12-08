import { createFileRoute } from "@tanstack/react-router";
import { WP_FILES } from "@/research/whitepaper-files";
import deckPdf from "@/assets/deck-v2/deck.pdf.asset.json";
import researchDeckPdf from "@/assets/canton-signals-open-source-intelligence-deck.pdf.asset.json";

// The interactive Deck's PDF is served through the same route.
const EXTRA: Record<string, { path: string; name: string }> = { "cantonsignals-deck": { path: deckPdf.url, name: "CantonSignals-Deck.pdf" }, "canton-deep-research-deck": { path: researchDeckPdf.url, name: "Canton-Deep-Research-Deck-Dark.pdf" } };

/* Same-origin white paper downloads.

   The stored PDFs live on Lovable's asset host, but a download button must
   resolve against whatever host is serving the site (canton.w3ai.io on Vercel,
   the Lovable host otherwise), so this route streams the stored copy back under
   the current site's own URL. Only slugs listed in the generated map are
   servable, so this can never be pointed at an arbitrary address. */

const HOST = "https://project--0010867a-6723-40dc-979c-6835a3042bf7.lovable.app";
// The asset host rejects non-browser user agents, so ask like a browser does.
const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";

export const Route = createFileRoute("/api/public/whitepaper-pdf")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const slug = new URL(request.url).searchParams.get("slug") || "";
        const file = WP_FILES[slug] ?? EXTRA[slug];
        if (!file) return Response.json({ error: "Unknown white paper." }, { status: 404 });
        try {
          const upstream = await fetch(HOST + file.path, { headers: { "User-Agent": UA } });
          if (!upstream.ok || !upstream.body) {
            return Response.json({ error: "This white paper could not be opened." }, { status: 502 });
          }
          return new Response(upstream.body, {
            status: 200,
            headers: {
              "Content-Type": "application/pdf",
              "Content-Disposition": `attachment; filename="${file.name}"`,
              "Cache-Control": "public, max-age=604800, immutable",
              "Access-Control-Allow-Origin": "*",
            },
          });
        } catch {
          return Response.json({ error: "This white paper could not be opened." }, { status: 502 });
        }
      },
    },
  },
});

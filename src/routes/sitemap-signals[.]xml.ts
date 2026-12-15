import { createFileRoute } from "@tanstack/react-router";
import { publicDb } from "@/lib/server/public-db";
import { signalsPage } from "@/lib/sitemap-signals.server";
import { XML_HEADERS, feedSitemapEntries, sitemapLang, urlSetXml } from "@/lib/sitemap-content";

const notFound = () => new Response("Sitemap page not found.", { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });

/* SHARED FILE: identical in every site's repo. */
/* Editorial signals (news, web and briefings) that open with a full article, newest first, numbered with ?page=. */
export const Route = createFileRoute("/sitemap-signals.xml")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const page = url.searchParams.get("page") || "1";
        const lang = sitemapLang(url);
        if (!/^[1-9]\d{0,3}$/.test(page) || lang === null) return notFound();
        try {
          const rows = await signalsPage(publicDb(), Number(page));
          if (!rows) return notFound();
          return new Response(urlSetXml(feedSitemapEntries(rows, 0.6), {}, { lang }), { headers: XML_HEADERS });
        } catch {
          return new Response("Sitemap is temporarily unavailable.", { status: 502, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
        }
      },
    },
  },
});

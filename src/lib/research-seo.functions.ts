import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { SITE_URL } from "@/site/site.config";
import { researchSeo, type ResearchReport, type ResearchSeo } from "./research-seo";

// Looks up one research report on the server so the research catalogues never ship to the browser.
// Same catalogues the sitemap lists (src/lib/sitemap-research.ts); deep dives are handled by the route.
export const getResearchSeo = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) => z.object({ id: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).max(160) }).parse(d))
  .handler(async ({ data }): Promise<ResearchSeo | null> => {
    try {
      const lists = await Promise.all([
        import("../../public/canton/research/core-2026.json"),
        import("../../public/canton/research/library-2026.json"),
        import("../../public/canton/research/rwa-2026.json"),
        import("../../public/canton/research/validators-2026.json"),
      ]);
      return researchSeo(lists.flatMap((m) => m.default as ResearchReport[]), data.id, SITE_URL);
    } catch (e) {
      console.error("research seo lookup failed", e);
      return null;
    }
  });

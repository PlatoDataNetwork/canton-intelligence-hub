import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

// Reads the stored rewrite for a feed story during page load, so the article renders immediately.
export const getIntelArticle = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) => z.object({ url: z.string().url().max(1500) }).parse(d))
  .handler(async ({ data }) => {
    try {
      const { getCachedArticle } = await import("@/research/rewrite.server");
      const a = await getCachedArticle(data.url);
      if (!a || typeof a["markdown"] !== "string") return null;
      return { markdown: a["markdown"], sourceUrl: typeof a["sourceUrl"] === "string" ? a["sourceUrl"] : undefined, truncated: !!a["truncated"] };
    } catch (e) {
      console.error("intel article read failed", e);
      return null;
    }
  });

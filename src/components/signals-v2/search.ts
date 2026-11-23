import { z } from "zod";
export const v2SearchSchema = z.object({
  cat: z.string().max(60).optional().catch(undefined),
  q: z.string().max(100).optional().catch(undefined),
  v: z.string().max(30).optional().catch(undefined),
  impact: z.string().max(10).optional().catch(undefined),
  tab: z.enum(["sources"]).optional().catch(undefined),
  sq: z.string().max(100).optional().catch(undefined),
  sk: z.enum(["web", "github"]).optional().catch(undefined),
  page: z.coerce.number().int().min(1).max(500).optional().catch(undefined),
});

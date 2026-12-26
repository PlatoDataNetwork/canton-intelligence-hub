import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { developerStatus, pageStatus, readDeveloperShard, researchStatus, siteOrigin, websiteProjectStatus, withLimit, type AddressStatus } from "./lookup.server";

export type { AddressStatus } from "./lookup.server";

type Report = { id?: unknown; file?: unknown };
const list = (m: { default: unknown }) => m.default as Report[];

/** Is /research/<id> a report the Research page opens? Read on the server so the catalogues never ship to the browser. */
export const checkResearchAddress = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) => z.object({ id: z.string().min(1).max(200) }).parse(d))
  .handler(async ({ data }): Promise<AddressStatus> => withLimit(() => researchStatus(data.id, {
    // The same five catalogues, from the same files, that the Research page loads in the browser.
    catalogues: async () => (await Promise.all([
      import("../../../public/canton/research/deepdives-2026.json"),
      import("../../../public/canton/research/validators-2026.json"),
      import("../../../public/canton/research/rwa-2026.json"),
      import("../../../public/canton/research/core-2026.json"),
      import("../../../public/canton/research/library-2026.json"),
    ])).map(list),
    editorial: async () => list(await import("../../../public/canton/research/editorial-2026.json")),
  })));

/** Is this /asset/<id>, /cip-media/<channel> or /developers/<id> address one its page opens? */
export const checkPageAddress = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) => z.object({ path: z.string().min(1).max(600) }).parse(d))
  .handler(async ({ data }): Promise<AddressStatus> => withLimit(() => pageStatus(data.path, async (id) => {
    const origin = await siteOrigin();
    return developerStatus(id, (n) => readDeveloperShard(origin, n).catch(() => null));
  })));

/** Is /projects/<slug> a project the website page opens? */
export const checkWebsiteProject = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) => z.object({ slug: z.string().min(1).max(200) }).parse(d))
  .handler(async ({ data }): Promise<AddressStatus> => withLimit(() => websiteProjectStatus(data.slug)));

import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { ProjectSeo, RegistryProject } from "./build";

// Looks up one Registry company on the server so the large registry snapshot never ships to the browser.
export const getProjectSeo = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) => z.object({ id: z.string().min(1).max(120) }).parse(d))
  .handler(async ({ data }): Promise<ProjectSeo | null> => {
    try {
      const [{ default: registry }, { buildProjectSeo }] = await Promise.all([
        import("../../../public/canton/data/registry.json"),
        import("./build"),
      ]);
      const p = (registry as unknown as { projects: RegistryProject[] }).projects.find((x) => x.id === data.id);
      return p ? buildProjectSeo(p) : null;
    } catch (e) {
      console.error("project seo lookup failed", e);
      return null;
    }
  });

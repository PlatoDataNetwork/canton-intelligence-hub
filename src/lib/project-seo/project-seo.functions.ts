import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { RegistryProject } from "./build";

export type ProjectSeoWire = { title: string; description: string; url: string; jsonLd: string };

// Looks up one Registry company on the server so the large registry snapshot never ships to the browser.
export const getProjectSeo = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) => z.object({ id: z.string().min(1).max(120) }).parse(d))
  .handler(async ({ data }): Promise<ProjectSeoWire | null> => {
    try {
      const [{ default: registry }, { buildProjectSeo }] = await Promise.all([
        import("../../../public/canton/data/registry.json"),
        import("./build"),
      ]);
      const p = (registry as unknown as { projects: RegistryProject[] }).projects.find((x) => x.id === data.id);
      if (!p) return null;
      const seo = buildProjectSeo(p);
      return { title: seo.title, description: seo.description, url: seo.url, jsonLd: JSON.stringify(seo.jsonLd).replace(/</g, "\\u003c") };
    } catch (e) {
      console.error("project seo lookup failed", e);
      return null;
    }
  });

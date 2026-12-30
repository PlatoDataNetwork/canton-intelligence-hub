import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { jsonLd } from "@/lib/json-ld";
import type { RegistryProject } from "./build";
import { lookupProject, type ProjectSeoResult } from "./lookup.server";

export type { ProjectSeoWire, ProjectSeoResult } from "./lookup.server";

// Looks up one Registry company on the server so the large registry snapshot never ships to the browser.
export const getProjectSeo = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) => z.object({ id: z.string().min(1).max(120) }).parse(d))
  .handler(async ({ data }): Promise<ProjectSeoResult> => lookupProject(data.id, {
    projects: async () => ((await import("../../../public/canton/data/registry.json")).default as unknown as { projects: RegistryProject[] }).projects,
    build: async (p) => {
      const seo = (await import("./build")).buildProjectSeo(p);
      return { title: seo.title, description: seo.description, url: seo.url, jsonLd: jsonLd(seo.jsonLd) };
    },
  }));

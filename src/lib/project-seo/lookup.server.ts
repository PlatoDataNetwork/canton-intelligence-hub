import { publicDb } from "@/lib/server/public-db";
import type { RegistryProject } from "./build";

export type ProjectSeoWire = { title: string; description: string; url: string; jsonLd: string };
/** ok: in the registry snapshot. listed: a company the Registry page can open without the snapshot.
    missing: every lookup worked and none knows the id. error: a lookup failed or was too slow. */
export type ProjectSeoResult = { status: "ok"; seo: ProjectSeoWire } | { status: "listed" } | { status: "missing" } | { status: "error" };

export const ADDITIONS_TIMEOUT_MS = 5000;

/** Is this id among the companies found by the daily directory check? Read only; null when the read failed. */
export async function inRegistryAdditions(id: string, ms = ADDITIONS_TIMEOUT_MS): Promise<boolean | null> {
  const { data, error } = await publicDb().from("registry_additions").select("id").eq("project->>id", id).limit(1).abortSignal(AbortSignal.timeout(ms));
  if (error || !data) return null;
  return data.length > 0;
}

/** Mirrors how the Registry page resolves an id (public/canton/app.js): an exact, case-sensitive match on the
    snapshot's ids, then on the ids of the merged `registry_additions` projects; no aliases or old ids. */
export async function lookupProject(id: string, deps: {
  projects: () => Promise<RegistryProject[]>;
  build: (p: RegistryProject) => Promise<ProjectSeoWire>;
  added?: (id: string) => Promise<boolean | null>;
  ms?: number;
}): Promise<ProjectSeoResult> {
  try {
    const p = (await deps.projects()).find((x) => x.id === id);
    if (p) return { status: "ok", seo: await deps.build(p) };
    // The page keeps its companies in a plain object, so names such as "constructor" resolve there too.
    if (id in {}) return { status: "listed" };
    const ms = deps.ms ?? ADDITIONS_TIMEOUT_MS;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const late = new Promise<null>((done) => { timer = setTimeout(() => done(null), ms); });
    const found = await Promise.race([(deps.added ?? ((x) => inRegistryAdditions(x, ms)))(id).catch(() => null), late]);
    clearTimeout(timer);
    if (found === null) return { status: "error" };
    return found ? { status: "listed" } : { status: "missing" };
  } catch (e) {
    console.error("project seo lookup failed", e);
    return { status: "error" };
  }
}

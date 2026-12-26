import { PRICED_ASSETS } from "@/research/cip-basket";
import { channelKey } from "@/sip/media-tabs";
import { DEV_SHARDS, shardOf } from "@/developers/data";

/** ok: the page opens it. missing: every lookup worked and none knows it. error: a lookup failed or was too slow. */
export type AddressStatus = "ok" | "missing" | "error";

/** Longest a lookup may take; a slower one counts as failed, never as missing. */
export const ADDRESS_TIMEOUT_MS = 5000;

/** Runs a lookup under the time limit; a thrown or slow lookup is "error", so the page keeps status 200. */
export async function withLimit(run: () => Promise<AddressStatus>, ms = ADDRESS_TIMEOUT_MS): Promise<AddressStatus> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<AddressStatus>((done) => { timer = setTimeout(() => done("error"), ms); });
  try {
    return await Promise.race([run().catch((): AddressStatus => "error"), late]);
  } finally {
    clearTimeout(timer);
  }
}

type Report = { id?: unknown; file?: unknown };

/** Mirrors research() in public/canton/app.js: an exact id in the page's catalogues that has an article file.
    Editorial reports are published as /research/<id> by the data export, so they are never judged missing. */
export async function researchStatus(id: string, deps: { catalogues: () => Promise<Report[][]>; editorial: () => Promise<Report[]> }): Promise<AddressStatus> {
  try {
    const lists = await deps.catalogues();
    if (lists.some((list) => !Array.isArray(list))) return "error";
    if (lists.flat().some((x) => x.id === id && !!x.file)) return "ok";
    const extra = await deps.editorial();
    if (!Array.isArray(extra)) return "error";
    return extra.some((x) => x.id === id) ? "ok" : "missing";
  } catch (e) {
    console.error("research address lookup failed", e);
    return "error";
  }
}

/** Mirrors developerQuery (src/developers/data.ts): the profile is an exact key in one shard file.
    `shard` returns null when the file could not be read. */
export async function developerStatus(id: string, shard: (n: number) => Promise<Record<string, unknown> | null>): Promise<AddressStatus> {
  try {
    const part = await shard(shardOf(id, DEV_SHARDS));
    if (!part) return "error";
    // The page reads shard[id], so names such as "constructor" resolve there too.
    return Object.prototype.hasOwnProperty.call(part, id) || id in {} ? "ok" : "missing";
  } catch (e) {
    console.error("developer address lookup failed", e);
    return "error";
  }
}

/** This site's own address for reading its static files. */
export async function siteOrigin(): Promise<string> {
  const [{ getRequest }, { HOME }] = await Promise.all([import("@tanstack/react-start/server"), import("@/lib/public-api/core")]);
  const requested = new URL(getRequest().url);
  // The internal project-- address refuses static files, so read them from the public one.
  return requested.hostname.startsWith("project--") ? HOME : requested.origin;
}

/** Reads one developer shard the way the browser does, from this site's own static files. */
export async function readDeveloperShard(origin: string, n: number, ms = ADDRESS_TIMEOUT_MS): Promise<Record<string, unknown> | null> {
  const res = await fetch(`${origin}/canton/data/developers/d/${n}.json`, { signal: AbortSignal.timeout(ms) });
  if (!res.ok) return null;
  const body: unknown = await res.json();
  return body && typeof body === "object" && !Array.isArray(body) ? (body as Record<string, unknown>) : null;
}

/**
 * Pages with their own route that render in the browser only: /asset/<id>, /cip-media/<channel> and
 * /developers/<id>. Anything else, and an id that cannot be decoded, is left to the page.
 */
export async function pageStatus(pathname: string, developer: (id: string) => Promise<AddressStatus>): Promise<AddressStatus> {
  const [page, raw, ...more] = pathname.split("/").filter(Boolean);
  if (!page || raw === undefined || more.length) return "ok";
  if (page !== "asset" && page !== "cip-media" && page !== "developers") return "ok";
  let id: string;
  try {
    id = decodeURIComponent(raw);
  } catch {
    return "ok";
  }
  // Same exact match as the asset route's own loader.
  if (page === "asset") return PRICED_ASSETS.some((x) => x.id === id) ? "ok" : "missing";
  // An unknown channel shows the default channel under a made-up address.
  if (page === "cip-media") return channelKey(id) ? "ok" : "missing";
  return developer(id);
}

/** Mirrors /api/public/projects?slug=: the website project page opens an exact slug in the projects table. */
export async function websiteProjectStatus(slug: string, ms = ADDRESS_TIMEOUT_MS): Promise<AddressStatus> {
  const wanted = slug.trim();
  if (!wanted) return "ok";
  const { publicDb } = await import("@/lib/server/public-db");
  const { data, error } = await publicDb().from("projects").select("slug").eq("slug", wanted).limit(1).abortSignal(AbortSignal.timeout(ms));
  if (error || !data) return "error";
  return data.length > 0 ? "ok" : "missing";
}

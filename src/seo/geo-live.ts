/* eslint-disable @typescript-eslint/no-explicit-any */
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { countLocs, engineAccess, parseRobots, sitemapChildren, sitemapKind } from "./geo-crawlers";
import { inspectHomepage, type HomeGeoSignals } from "./home-geo-audit";

// Access and discovery are read live from this host's own files; visibility scores come from saved Analytics.
const text = async (u: string) => { const r = await fetch(u, { cache: "no-store" }); if (!r.ok) throw new Error(`${u} ${r.status}`); return { body: await r.text(), type: r.headers.get("content-type") ?? "" }; };
const jsonFile = async (path: string) => { const r = await fetch(path, { cache: "no-store" }); if (!r.ok || !r.headers.get("content-type")?.includes("application/json")) return false; try { const value = await r.json(); return !!value && typeof value === "object"; } catch { return false; } };
const readAiFiles = async () => {
  const paths = { summary: "/ai/summary.json", faq: "/ai/faq.json", service: "/ai/service.json", agent: "/.well-known/webmcp.json" } as const;
  const entries = await Promise.all(Object.entries(paths).map(async ([key, path]) => [key, await jsonFile(path)] as const));
  return Object.fromEntries(entries) as Record<keyof typeof paths, boolean>;
};
export const fmt = (v: any) => (typeof v === "number" && isFinite(v) ? v.toLocaleString("en-US") : "—");
export const PAL = ["c1", "c2", "c3", "c4", "c5", "c6"];

async function readSitemaps() {
  const index = await text("/sitemap.xml");
  const children = sitemapChildren(index.body);
  if (!children.length) return { files: [{ path: "/sitemap.xml", kind: "Pages" as const, count: countLocs(index.body), ok: true }] };
  const files: { path: string; kind: ReturnType<typeof sitemapKind>; count: number; ok: boolean }[] = new Array(children.length);
  let next = 0;
  const worker = async () => {
    for (let i = next++; i < children.length; i = next++) {
      const path = children[i]!;
      let count = 0, ok = false;
      for (let attempt = 0; attempt < 2 && !ok; attempt++) {
        try { count = countLocs((await text(path)).body); ok = true; }
        catch { await new Promise((r) => setTimeout(r, 600)); }
      }
      files[i] = { path, kind: sitemapKind(path), count, ok };
    }
  };
  await Promise.all(Array.from({ length: Math.min(4, children.length) }, worker));
  return { files };
}

/** One set of live reads shared by every tab that shows GEO headline figures. */
export function useGeoLive() {
  const robotsQ = useQuery({ queryKey: ["geo", "robots"], queryFn: () => text("/robots.txt"), staleTime: 300_000 });
  const llmsQ = useQuery({ queryKey: ["geo", "llms"], queryFn: () => text("/llms.txt"), staleTime: 300_000, retry: false });
  const mapQ = useQuery({ queryKey: ["geo", "sitemaps"], queryFn: readSitemaps, staleTime: 3600_000 });
  const homeQ = useQuery({ queryKey: ["geo", "homepage"], queryFn: () => text("/"), staleTime: 300_000 });
  const aiQ = useQuery({ queryKey: ["geo", "ai-files"], queryFn: readAiFiles, staleTime: 300_000 });

  const robots = useMemo(() => (robotsQ.data ? parseRobots(robotsQ.data.body) : null), [robotsQ.data]);
  const home = useMemo(() => homeQ.data && typeof DOMParser !== "undefined" ? inspectHomepage(new DOMParser().parseFromString(homeQ.data.body, "text/html")) : null, [homeQ.data]);
  const engines = useMemo(() => (robots ? engineAccess(robots) : []), [robots]);
  const crawlers = engines.flatMap((e) => e.crawlers.map((c) => ({ ...c, engine: e.engine.name, key: e.engine.key })));
  const allowed = crawlers.filter((c) => c.access !== "blocked").length;
  const named = crawlers.filter((c) => c.access === "explicit").length;

  const files = mapQ.data?.files ?? [];
  const kinds = (["Pages", "Registry", "Stories", "Other"] as const).map((k) => ({ k, n: files.filter((f) => f.kind === k).reduce((a, f) => a + f.count, 0), files: files.filter((f) => f.kind === k).length })).filter((x) => x.files > 0);
  const urls = files.reduce((a, f) => a + f.count, 0);

  const llmsOk = !!llmsQ.data && llmsQ.data.type.includes("text/plain") && llmsQ.data.body.trimStart().startsWith("#");
  const llmsLinks = llmsOk ? (llmsQ.data!.body.match(/\]\(https?:\/\//g) ?? []).length : 0;
  const access = (ua: string) => crawlers.find((c) => c.ua === ua)?.access;
  const homeCheck = (fn: (h: HomeGeoSignals) => boolean) => homeQ.isLoading ? null : home ? fn(home) : false;
  const homeDetail = (fn: (h: HomeGeoSignals) => string, fallback: string) => home ? fn(home) : fallback;

  // Every line checks a live response. None of these values estimates future citations or ranking.
  const checks: { label: string; pass: boolean | null; detail: string }[] = [
    { label: "robots.txt is reachable", pass: robotsQ.isLoading ? null : !!robots, detail: robots ? `${robots.groups.length} crawler groups` : "Could not be read" },
    { label: "ChatGPT search crawler allowed", pass: robots ? access("OAI-SearchBot") !== "blocked" : null, detail: "OAI-SearchBot" },
    { label: "Perplexity crawler allowed", pass: robots ? access("PerplexityBot") !== "blocked" : null, detail: "PerplexityBot" },
    { label: "Claude search crawler allowed", pass: robots ? access("Claude-SearchBot") !== "blocked" : null, detail: "Claude-SearchBot" },
    { label: "Google and Bing crawlers allowed", pass: robots ? access("Googlebot") !== "blocked" && access("Bingbot") !== "blocked" : null, detail: "Googlebot · Bingbot" },
    { label: "Sitemap declared in robots.txt", pass: robots ? robots.sitemaps.length > 0 : null, detail: robots?.sitemaps[0] ?? "No Sitemap line" },
    { label: "Sitemap files load", pass: mapQ.isLoading ? null : files.length > 0 && files.every((f) => f.ok), detail: files.length ? (files.every((f) => f.ok) ? `${files.length} files · ${fmt(urls)} addresses` : `${files.filter((f) => !f.ok).length} of ${files.length} files failed to load`) : "Could not be read" },
    { label: "llms.txt served as plain text", pass: llmsQ.isLoading ? null : llmsOk, detail: llmsOk ? `${llmsLinks} linked pages` : "Missing or not plain text" },
    { label: "Homepage H1 matches the brand", pass: homeCheck((h) => h.h1 === "Canton Signals"), detail: homeDetail((h) => h.h1 || "Missing H1", "Homepage unavailable") },
    { label: "Canonical homepage address", pass: homeCheck((h) => h.canonical === "https://canton.w3ai.io/"), detail: homeDetail((h) => h.canonical || "Missing canonical", "Homepage unavailable") },
    { label: "WebSite and Organization schema", pass: homeCheck((h) => ["WebSite", "Organization"].every((t) => h.schemaTypes.includes(t))), detail: homeDetail((h) => h.schemaTypes.join(" · ") || "No schema found", "Homepage unavailable") },
    { label: "FAQPage and WebApplication schema", pass: homeCheck((h) => ["FAQPage", "WebApplication"].every((t) => h.schemaTypes.includes(t))), detail: "Matches visible FAQs and the free Terminal" },
    { label: "Schema description matches metadata", pass: homeCheck((h) => !!h.metaDescription && h.schemaDescriptions.includes(h.metaDescription)), detail: "Consistent entity description" },
    { label: "Homepage has a modification date", pass: homeCheck((h) => h.hasDateModified), detail: "dateModified in JSON-LD" },
    { label: "Publisher contact and social identity", pass: homeCheck((h) => h.hasContactPoint && h.sameAsCount > 0), detail: homeDetail((h) => `${h.sameAsCount} sameAs profiles`, "Homepage unavailable") },
    { label: "Every homepage image has alt text", pass: homeCheck((h) => h.imagesWithoutAlt === 0), detail: homeDetail((h) => `${h.imagesWithoutAlt} missing`, "Homepage unavailable") },
    { label: "Lists, comparison table and attributed quote", pass: homeCheck((h) => h.hasListsAndTables && h.hasAttributedQuote), detail: "Machine-readable content formats" },
    { label: "Skip link and voice summary", pass: homeCheck((h) => h.hasSkipLink && h.hasSpeakable), detail: "Accessibility and Speakable schema" },
    { label: "Authoritative external sources linked", pass: homeCheck((h) => h.externalSourceCount >= 3), detail: homeDetail((h) => `${h.externalSourceCount} official documentation/source links`, "Homepage unavailable") },
    { label: "RSS feed linked in the page head", pass: homeCheck((h) => h.hasRss), detail: "/rss.xml" },
    { label: "AI summary, FAQ and service JSON", pass: aiQ.isLoading ? null : !!aiQ.data && aiQ.data.summary && aiQ.data.faq && aiQ.data.service, detail: aiQ.data ? `${[aiQ.data.summary, aiQ.data.faq, aiQ.data.service].filter(Boolean).length}/3 readable JSON files` : "Files unavailable" },
    { label: "AI agent tool manifest", pass: aiQ.isLoading ? null : !!aiQ.data?.agent, detail: "/.well-known/webmcp.json" },
  ];
  const done = checks.filter((c) => c.pass != null);
  const passed = done.filter((c) => c.pass).length;
  const ready = done.length ? Math.round((passed / done.length) * 100) : 0;

  const live = robotsQ.isFetching || mapQ.isFetching || llmsQ.isFetching || homeQ.isFetching || aiQ.isFetching;
  const checkedAt = Math.max(robotsQ.dataUpdatedAt, mapQ.dataUpdatedAt, llmsQ.dataUpdatedAt, homeQ.dataUpdatedAt, aiQ.dataUpdatedAt);

  return { robotsQ, llmsQ, mapQ, homeQ, aiQ, robots, home, engines, crawlers, allowed, named, files, kinds, urls, llmsOk, llmsLinks, access, homeCheck, homeDetail, checks, done, passed, ready, live, checkedAt };
}

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import FEED_SOURCES from "@/research/feed-sources.json";
import registry from "../../public/canton/data/registry.json";
import { hostOf } from "@/intel/intel";
import { judgeStory, type GateStory } from "@/research/story-gate";
import { GATE_COMPANIES, GATE_CONFIG as cfg, companiesNamedIn, gateCompaniesFor, isCompanySite } from "@/site/story-gate-site";

/* PER-SITE FILE: this site's settings for the shared story gate. */
const engine = readFileSync("src/intel/engine.server.ts", "utf8");
const OFFICIAL = [...engine.slice(engine.indexOf("const OFFICIAL = ["), engine.indexOf("];", engine.indexOf("const OFFICIAL = [")))
  .matchAll(/id: "([^"]+)", name: "[^"]+", website: "([^"]+)", priority: "(P\d)", category: "([^"]+)"/g)]
  .map(([, id, website, priority, category]) => ({ id: id!, website: website!, priority: priority!, category: category! }));
const NOW = Date.parse("2026-12-24T12:00:00Z");
const story = (over: Partial<GateStory>): GateStory => ({ url: "https://example.com/news/a", host: "example.com", title: "", description: "", projectIds: [], ownSite: false, publishedAt: "2026-12-24T08:00:00Z", ...over });
const judge = (over: Partial<GateStory>) => judgeStory(story(over), gateCompaniesFor(over.projectIds ?? []), cfg, NOW);

describe("story gate settings", () => {
  it("treats exactly the P0 sources as official, not another subdomain", () => {
    expect(OFFICIAL.length).toBeGreaterThanOrEqual(9);
    for (const o of OFFICIAL) expect(cfg.officialHosts.test(new URL(o.website).hostname), o.id).toBe(o.priority === "P0");
    for (const host of ["blog.digitalasset.com", "docs.canton.network", "notcanton.network", "canton.network.example.com", "coindesk.com"]) expect(cfg.officialHosts.test(host), host).toBe(false);
  });
  it("lists every followed publication as media, and only known sources", () => {
    for (const o of OFFICIAL.filter((o) => o.category === "publication")) expect(cfg.mediaIds.has(o.id), o.id).toBe(true);
    const known = new Set([...OFFICIAL.map((o) => o.id), ...GATE_COMPANIES.map((c) => c.id)]);
    expect([...cfg.mediaIds].filter((id) => !known.has(id))).toEqual([]);
  });
  it("covers every Registry project", () => {
    const ids = new Set(GATE_COMPANIES.map((c) => c.id));
    // A failure here means the Registry snapshot gained projects: rebuild src/site/story-gate-extra.json.
    expect((registry as { projects: { id: string }[] }).projects.map((p) => p.id).filter((id) => !ids.has(id))).toEqual([]);
    expect(ids.size).toBe(GATE_COMPANIES.length);
    for (const name of ["Fireblocks", "Hypernative", "Broadridge", "Goldman Sachs"]) expect(GATE_COMPANIES.find((c) => c.name === name)?.distinctive, name).toBe(true);
    for (const name of ["Circle", "Gemini", "Ledger", "Float", "Gate", "DRW"]) expect(GATE_COMPANIES.find((c) => c.name === name)?.distinctive, name).toBe(false);
  });
  it("recognises the network by name", () => {
    for (const t of ["Canton Network adds a validator", "canton coin supply grows", "$CC rises 4%", "Daml 3 ships", "Global Synchronizer fees fall", "Goldman joins Canton pilot", "Canton's tokenized repo volume doubles"]) expect(cfg.network.test(t), t).toBe(true);
  });
  it("never reads the Swiss or place-name sense as the network", () => {
    for (const t of ["The canton of Zurich approves a crypto tax rule", "Swiss canton Zug accepts bitcoin for taxes", "Swiss Canton Zug expands its pilot", "The Canton of Geneva backs a fintech hub", "Canton, Ohio police issue a scam warning", "Exporters gather at the Canton Fair", "Cantonese traders buy stablecoins", "Bitcoin falls as stablecoin settlement grows", "Tokenized assets pass $30 billion"]) expect(cfg.network.test(t), t).toBe(false);
    expect(judge({ title: "The canton of Zurich approves a crypto tax rule" }).ok).toBe(false);
  });
  it("qualifies a story about Canton or about a Registry company, and nothing else", () => {
    const fireblocks = FEED_SOURCES.projects.find((p) => p.name === "Fireblocks")!;
    expect(judge({ title: "Canton Network settles its first tokenized repo" }).reason).toBe("network in headline");
    expect(judge({ title: "Fireblocks launches custody for tokenized funds", projectIds: [fireblocks.id] }).reason).toBe("company in headline");
    expect(judge({ title: "Bitcoin slides as traders await inflation data" }).ok).toBe(false);
    expect(judge({ title: "Stablecoin settlement volume reaches a record" }).ok).toBe(false);
    expect(judge({ title: "Canton price prediction for the new year" }).ok).toBe(false);
  });
  it("finds companies by whole name and exact letter case", () => {
    const id = (name: string) => GATE_COMPANIES.find((c) => c.name === name)!.id;
    expect(companiesNamedIn("Fireblocks and Goldman Sachs ship an update")).toEqual(expect.arrayContaining([id("Fireblocks"), id("Goldman Sachs")]));
    expect(companiesNamedIn("a circle of friends opened the gate; Fireblockser")).toEqual([]);
  });
  it("knows a company's own site from someone else's", () => {
    const p = FEED_SOURCES.projects.find((x) => x.name === "Fireblocks")!, host = hostOf(p.website);
    expect(isCompanySite(host, [p.id])).toBe(true);
    expect(isCompanySite(`blog.${host}`, [p.id])).toBe(true);
    expect(isCompanySite("coindesk.com", [p.id])).toBe(false);
  });
});

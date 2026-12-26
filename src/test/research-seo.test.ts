import { describe, expect, it, vi } from "vitest";
import core from "../../public/canton/research/core-2026.json";
import library from "../../public/canton/research/library-2026.json";
import rwa from "../../public/canton/research/rwa-2026.json";
import validators from "../../public/canton/research/validators-2026.json";
import { cutDescription, researchSeo, type ResearchReport } from "@/lib/research-seo";

vi.mock("@/lib/research-seo.functions", () => ({ getResearchSeo: vi.fn() }));
vi.mock("@/lib/project-seo/project-seo.functions", () => ({ getProjectSeo: vi.fn() }));
import { Route } from "@/routes/_dashboard.$";

const SITE = "https://canton.w3ai.io";
const reports = [...core, ...library, ...rwa, ...validators] as ResearchReport[];
type Meta = { title?: string; name?: string; property?: string; content?: string };
const head = (splat: string, loaderData: unknown) =>
  (Route.options.head as unknown as (a: { params: { _splat: string }; loaderData: unknown }) => { meta: Meta[] })({ params: { _splat: splat }, loaderData }).meta;
const tag = (meta: Meta[], key: string) => meta.find((m) => m.name === key || m.property === key)?.content;

describe("research report titles", () => {
  it("cuts a long summary at a word boundary near 155 characters", () => {
    const long = "DTCC’s Canton launch marks service availability, not proven adoption at scale. Understand what access agreements, eligible assets, and operational evidence actually show today.";
    const cut = cutDescription(long);
    expect(cut.length).toBeLessThanOrEqual(156);
    expect(cut.endsWith("…")).toBe(true);
    expect(long.startsWith(cut.slice(0, -1))).toBe(true);
    expect(long.charAt(cut.length - 1)).toMatch(/[\s,;:.]/);
    expect(cutDescription("A short summary.")).toBe("A short summary.");
  });
  it("gives every catalogued report its own title and summary", () => {
    expect(reports).toHaveLength(52);
    for (const report of reports) {
      const seo = researchSeo(reports, report.id, SITE);
      expect(seo?.title).toBe(`${report.title} | Canton Signals`);
      expect(seo?.url).toBe(`${SITE}/research/${report.id}`);
      expect(seo?.description.length).toBeGreaterThan(20);
      expect(seo?.description.length).toBeLessThanOrEqual(156);
      // Only the catalogue's own words, never new text.
      expect(report.desc.replace(/\s+/g, " ").trim().startsWith(seo!.description.replace(/…$/, ""))).toBe(true);
    }
  });
  it("returns nothing for an unknown report", () => {
    expect(researchSeo(reports, "no-such-report", SITE)).toBeNull();
  });
  it("the page uses the looked-up tags", () => {
    const seo = researchSeo(reports, "canton-vs-chainlink-dvp", SITE);
    const meta = head("research/canton-vs-chainlink-dvp", { projectSeo: null, researchSeo: seo });
    expect(meta.find((m) => m.title)?.title).toBe("Canton vs. Chainlink: Messaging-Based vs. Synchronized DvP | Canton Signals");
    expect(tag(meta, "description")).toBe(seo?.description);
    expect(tag(meta, "og:title")).toBe(seo?.title);
    expect(tag(meta, "og:description")).toBe(seo?.description);
    expect(tag(meta, "og:type")).toBe("article");
    expect(tag(meta, "og:url")).toBe(`${SITE}/research/canton-vs-chainlink-dvp`);
  });
  it("an unknown report keeps the generic tags", () => {
    const meta = head("research/no-such-report", { projectSeo: null, researchSeo: null });
    expect(meta.find((m) => m.title)?.title).toBe("research — Canton Signals Dashboard");
    expect(tag(meta, "description")).toBe("Research and analytics across the Canton ecosystem.");
  });
});

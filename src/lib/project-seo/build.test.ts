import { describe, expect, it } from "vitest";
import { buildProjectSeo, clip } from "./build";

const base = { id: "acme", name: "Acme", descriptions: [{ text: "Acme builds custody rails on Canton." }] };

describe("buildProjectSeo", () => {
  it("points the page at its /registry/{id} address", () => {
    expect(buildProjectSeo(base).url).toBe("https://canton.w3ai.io/registry/acme");
  });
  it("adds SoftwareSourceCode only when a GitHub link exists", () => {
    const types = (p: Parameters<typeof buildProjectSeo>[0]) =>
      (buildProjectSeo(p).jsonLd["@graph"] as { "@type": string }[]).map((n) => n["@type"]);
    expect(types(base)).not.toContain("SoftwareSourceCode");
    expect(types({ ...base, links: [{ type: "github", url: "https://github.com/acme" }] })).toContain("SoftwareSourceCode");
  });
  it("omits facts the registry does not have", () => {
    const org = (buildProjectSeo(base).jsonLd["@graph"] as Record<string, unknown>[])[0]!;
    expect(org["foundingDate"]).toBeUndefined();
    expect(org["founder"]).toBeUndefined();
  });
  it("keeps descriptions within 160 characters on whole words", () => {
    const d = clip("word ".repeat(80), 160);
    expect(d.length).toBeLessThanOrEqual(160);
    expect(d.endsWith("word…")).toBe(true);
  });
});

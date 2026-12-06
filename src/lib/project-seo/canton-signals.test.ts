import { describe, expect, it } from "vitest";
import registry from "../../../public/canton/data/registry.json";
import { buildProjectSeo } from "./build";

const project = (registry.projects as Array<Record<string, unknown>>).find((p) => p["id"] === "canton-signals");

describe("Canton Signals Registry profile", () => {
  it("uses the confirmed public website and independent directory source", () => {
    expect(project).toMatchObject({ name: "Canton Signals", website: "https://canton.w3ai.io/", verification: "independent_only" });
    expect(project?.["sources"]).toEqual(expect.arrayContaining([expect.objectContaining({ url: "https://cctools.network/ecosystem/canton-signals" })]));
  });

  it("publishes only the confirmed official repository as its source-code link", () => {
    const links = project?.["links"] as Array<{ type: string; url: string }>;
    expect(links.filter((l) => l.type === "github").map((l) => l.url)).toEqual(["https://github.com/PlatoDataNetwork/canton-intelligence-hub"]);
    const graph = buildProjectSeo(project as never).jsonLd["@graph"] as Array<Record<string, unknown>>;
    expect(graph.find((n) => n["@type"] === "SoftwareSourceCode")?.["codeRepository"]).toBe("https://github.com/PlatoDataNetwork/canton-intelligence-hub");
  });
});

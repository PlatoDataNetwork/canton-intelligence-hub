import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { HOME_FAQ } from "@/components/site/home-geo";

const read = (path: string) => readFileSync(resolve(process.cwd(), path), "utf8");

describe("public AI discovery files", () => {
  it.each(["public/llms.txt", "public/.well-known/llms.txt"])("%s starts with H1, a description and organized links", (path) => {
    const body = read(path);
    expect(body.startsWith("# Canton Signals\n\n> ")).toBe(true);
    expect(body).toContain("## Start here");
    expect(body).toContain("## API");
    expect(body).toContain("Updated: 2026-12-06");
    expect((body.match(/\]\(https:\/\/canton\.w3ai\.io/g) ?? []).length).toBeGreaterThan(15);
  });

  it.each(["summary", "service"])("serves valid /ai/%s.json", (name) => {
    const value = JSON.parse(read(`public/ai/${name}.json`));
    expect(typeof value).toBe("object");
    expect(Object.keys(value).length).toBeGreaterThan(2);
  });

  it("publishes all five homepage questions in /ai/faq.json", () => {
    const value = JSON.parse(read("public/ai/faq.json"));
    expect(value.faq).toEqual(HOME_FAQ.map(([question, answer]) => ({ question, answer })));
  });

  it("describes three concrete agent tools without credentials in the manifest", () => {
    const manifest = JSON.parse(read("public/.well-known/webmcp.json"));
    expect(manifest.tools).toHaveLength(3);
    expect(manifest.tools.map((tool: { name: string }) => tool.name)).toEqual(["search_projects", "read_signals", "read_site_summary"]);
    expect(JSON.stringify(manifest)).not.toMatch(/api[_-]?key\s*[:=]\s*['\"][^'\"]/i);
  });
});

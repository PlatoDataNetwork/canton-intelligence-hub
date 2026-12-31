import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";

/**
 * Pages that render SiteLayout draw their own header. The root shell also draws the
 * global header (PartnerBar) unless the path counts as a site page, so a site page
 * missing from that rule shows two identical headers stacked.
 */
const ROOT = readFileSync("src/routes/__root.tsx", "utf8");

function sitePaths(): Set<string> {
  const match = ROOT.match(/const SITE_PATHS = new Set\(\[(.*?)\)\);/s);
  const raw = match?.[1];
  if (!raw) throw new Error("SITE_PATHS not found in __root.tsx");
  return new Set([...raw.matchAll(/"([^"]+)"/g)].map((m) => m[1] ?? ""));
}

function sitePrefixes(): string[] {
  const expr = ROOT.match(/const isSite = [\s\S]*?\n/)?.[0];
  if (!expr) throw new Error("isSite expression not found in __root.tsx");
  return [...expr.matchAll(/clean\.startsWith\("([^"]+)"\)/g)].map((m) => m[1] ?? "");
}

/** Route files that end up rendering the shared site header. */
function headerRoutes(): string[] {
  const layoutUsers = new Set(["SiteLayout", "HomePage", "IntelligencePage", "DataExports", "MediaLibrary"]);
  const out: string[] = [];
  for (const file of readdirSync("src/routes").filter((f) => f.endsWith(".tsx"))) {
    if (file.startsWith("_dashboard") || file === "__root.tsx" || file.startsWith("app.")) continue;
    const src = readFileSync(`src/routes/${file}`, "utf8");
    const renders = [...src.matchAll(/import \{([^}]+)\} from "@\/components\/site\/(\w+)"/g)].some(
      (m) => layoutUsers.has(m[2]!) && m[1]!.split(",").map((s) => s.trim()).includes(m[2]!),
    );
    if (renders) out.push(file);
  }
  return out;
}

/** Concrete URL a file route serves, with params replaced by a sample value. */
function pathOf(file: string): string {
  const base = file.replace(/\.tsx$/, "");
  const segments = base
    .split(".")
    .filter((s) => s !== "index")
    .map((s) => (s.startsWith("$") ? "sample" : s.replace(/_$/, "")))
    .filter(Boolean);
  return segments.length ? `/${segments.join("/")}` : "/";
}

describe("single header on site pages", () => {
  const paths = sitePaths();
  const prefixes = sitePrefixes();
  const covers = (clean: string) =>
    clean === "/videos" || paths.has(clean) || prefixes.some((p) => clean.startsWith(p));

  it("covers the media library and each video page", () => {
    expect(covers("/media")).toBe(true);
    expect(covers("/media/contemporary-money")).toBe(true);
  });

  it("every page rendering the shared site header is treated as a site page", () => {
    const offenders = headerRoutes()
      .map((file) => ({ file, path: pathOf(file) }))
      .filter(({ path }) => !covers(path));
    expect(offenders.map((o) => `${o.file} → ${o.path}`)).toEqual([]);
  });
});

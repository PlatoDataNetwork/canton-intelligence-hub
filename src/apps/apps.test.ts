import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";
import { afterEach, describe, expect, it, vi } from "vitest";
import { NAV_GROUPS, NAV_ICONS, isNativePath, navKey } from "@/components/dashboard/nav";
import { PAGES } from "@/components/dashboard/search-data";
import { OPENAPI_V2 } from "@/lib/public-api/openapi";
import { UNKNOWN_ENDPOINT, endpointPattern, isLoggedRequest, knownErrorCode } from "@/lib/public-api/request-log";
import { SITE_PAGE_PATHS } from "@/site/site.config";
import { TOPICS } from "@/wiki/topics";
import manifest from "../../.lovable/mcp/manifest.json";
import { BASE, METHODS, anthropicTools, openaiTools, pythonClient, toolRunner, tools, typescriptClient } from "./agent-sdk/sdk";
import { matches, parseQuery } from "./alerts/query";
import { checkDraft, evaluate, isNews, readRules, remember, type Readings, type Rule } from "./alerts/rules";
import { parseCips } from "./governance/cips";
import { isGovernanceStory } from "./governance/stories";
import { GUIDES, SOURCES } from "./learn/guides";
import { networkState, recognise } from "./live-status/lookup";
import { buildIndex, highlight, search } from "./oracle/search";
import type { Doc } from "./oracle/types";
import { fillBuckets } from "./telemetry/types";

const PUBLIC = ["agent-sdk", "learn", "alerts", "oracle", "governance", "network-status"], INTERNAL = "api-analytics";

describe("the seven applications in the menu, search and sitemap", () => {
  const group = (label: string) => NAV_GROUPS.find(([g]) => g === label)?.[1] ?? [];
  it.each([
    ["Signals & Events", "alerts", "Alerts"], ["Markets & Chain", "network-status", "Live Status"], ["Markets & Chain", "governance", "Governance"], ["Research", "learn", "Learn DeFi"],
    ["Assistant", "oracle", "Oracle"], ["Data & API", "agent-sdk", "Agent SDK"], ["Data & API", "api-analytics", "API Telemetry"],
  ])("%s lists /%s as %s, with an icon and a native page", (g, key, label) => {
    expect(group(g)).toContainEqual([key, label]);
    expect(NAV_ICONS[key]).toBeTruthy();
    expect(isNativePath(`/${key}`)).toBe(true);
    expect(navKey(key)).toBe(key);
  });
  it("puts the public pages in the sitemap and search, and keeps the internal one out of both", () => {
    for (const p of PUBLIC) { expect(SITE_PAGE_PATHS).toContain(`/${p}`); expect(PAGES.map((x) => x.k)).toContain(p); }
    expect(SITE_PAGE_PATHS).not.toContain(`/${INTERNAL}`);
    expect(PAGES.map((x) => x.k)).not.toContain(INTERNAL);
    expect(readFileSync("scripts/algolia-sync.mjs", "utf8")).not.toContain(INTERNAL);
    expect(readFileSync(`src/routes/_dashboard.${INTERNAL}.tsx`, "utf8")).toMatch(/pageHead\([^)]*, true\)/);
  });
  it("carries nothing over from the sandbox site", () => {
    const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(join(dir, e.name)) : [join(dir, e.name)]));
    for (const f of [...files("src/apps"), ...[...PUBLIC, INTERNAL].map((p) => `src/routes/_dashboard.${p}.tsx`)].filter((x) => !x.endsWith(".test.ts"))) expect(readFileSync(f, "utf8"), f).not.toMatch(/sandbox/i);
  });
});

describe("Agent SDK matches the published API", () => {
  const known = Object.keys(OPENAPI_V2.paths);
  /** A path in generated code, with each inserted value turned back into a placeholder. */
  const shape = (p: string) => p.replace(/\$?\{[^}]*\}/g, "{}");
  const shapes = new Set(known.map(shape));
  it.each([["TypeScript", typescriptClient()], ["Python", pythonClient()], ["OpenAI", openaiTools()], ["Anthropic", anthropicTools()], ["runner", toolRunner()]])("%s names only endpoints in the OpenAPI description", (_name, code) => {
    const used = [...code.replace(/\{quote\([^)]*\)\}/g, "{}").matchAll(/["`\s](\/v2\/[^\s"`']*)/g)].map((m) => shape(m[1]!));
    if (/client|PATHS/i.test(code)) expect(used.length).toBeGreaterThan(5);
    for (const path of used) expect(shapes, path).toContain(path);
  });
  it("uses this site's address", () => expect(BASE).toBe("https://canton.w3ai.io/api/public"));

  afterEach(() => vi.unstubAllGlobals());
  it("the TypeScript client compiles and really calls those endpoints with the key", async () => {
    const out = ts.transpileModule(typescriptClient(), { reportDiagnostics: true, compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 } });
    expect(out.diagnostics).toEqual([]);
    const sent: { url: URL; key: string }[] = [];
    vi.stubGlobal("fetch", async (url: URL, init: { headers: Record<string, string> }) => { sent.push({ url, key: init.headers["x-api-key"]! }); return Response.json({ data: [] }); });
    const { CantonSignals } = new Function(`${out.outputText.replace(/export class/g, "class")}; return { CantonSignals };`)() as { CantonSignals: new (k: string) => Record<string, (...a: unknown[]) => Promise<unknown>> };
    const client = new CantonSignals("csk_test");
    for (const m of METHODS) {
      const holes = [...m.path.matchAll(/\{(\w+)\}/g)].map((x) => (x[1] === "format" ? "json" : "a/b"));
      await client[m.ts]!(...holes);
      const last = sent.at(-1)!, path = last.url.pathname.replace("/api/public", "");
      expect(last.key).toBe("csk_test");
      expect(path).toBe(m.path.replace("{format}", "json").replace(/\{\w+\}/g, "a%2Fb"));
    }
    await client["projects"]!({ q: "wallet", limit: 5 });
    expect(sent.at(-1)!.url.search).toBe("?q=wallet&limit=5");
  });
  it("reports the API's own error code", async () => {
    const out = ts.transpileModule(typescriptClient(), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 } }).outputText;
    vi.stubGlobal("fetch", async () => Response.json({ error: { code: "invalid_api_key", message: "No" } }, { status: 401 }));
    const { CantonSignals } = new Function(`${out.replace(/export class/g, "class")}; return { CantonSignals };`)() as { CantonSignals: new (k: string) => { health(): Promise<unknown> } };
    await expect(new CantonSignals("x").health()).rejects.toMatchObject({ status: 401, code: "invalid_api_key" });
  });
  it("offers only tool parameters the endpoint accepts", () => {
    for (const t of tools()) for (const r of t.schema.required) expect(t.schema.properties[r]).toBeDefined();
    expect(tools().map((t) => t.name)).toContain("canton_projects");
  });
  it("lists the MCP tools this server registers", () => {
    const names = readdirSync("src/lib/mcp/tools").map((f) => /name: "([a-z_]+)"/.exec(readFileSync(`src/lib/mcp/tools/${f}`, "utf8"))?.[1]).sort();
    expect(manifest.mcp.tools.map((t) => t.name).sort()).toEqual(names);
    expect(manifest.auth.type).toBe("none");
  });
});

describe("Learn guides", () => {
  it("source every step and link only to pages that exist", () => {
    for (const g of GUIDES) {
      for (const s of g.steps) { expect(s.sources.length, s.title).toBeGreaterThan(0); for (const id of s.sources) expect(SOURCES[id].url).toMatch(/^https:\/\/(docs\.canton\.network|canton\.w3ai\.io)\//); }
      for (const r of g.related) {
        const [path = "", query = ""] = r.to.split("#")[0]!.split("?");
        expect(SITE_PAGE_PATHS, r.to).toContain(path);
        const topic = new URLSearchParams(query).get("topic");
        if (topic) expect(TOPICS.map((t) => t.id)).toContain(topic);
      }
    }
  });
});

const ok = (q: string) => { const p = parseQuery(q); if (!p.ok) throw new Error(p.error); return p.query; };
describe("alert keyword rules", () => {
  it.each([
    ["validator", "New Validators join Canton", true], ["validator", "Validation rules", false],
    ["repo OR treasury", "A tokenized treasury fund", true], ["repo AND treasury", "A tokenized treasury fund", false],
    ["tokenized treasury", "Treasury assets get tokenized", true], ['"tokenized treasury"', "Treasury assets get tokenized", false], ['"tokenized treasury"', "The tokenized-treasury market", true],
    ["canton AND vote OR usdc", "USDC lands on Solana", true], ["canton AND (vote OR usdc)", "USDC lands on Solana", false], ["canton and (vote or usdc)", "Canton vote passes", true],
    ['"or"', "Buy or sell", true], ["Société", "SOCIETE Generale joins", true], ["CIP-0104", "Charges under CIP-0104", true], ["“super validator”", "A super validator joins", true],
  ])("%s on “%s” → %s", (rule, text, hit) => expect(matches(ok(rule), text)).toBe(hit));
  it.each(["", "   ", "OR", "a OR", "AND b", "a AND OR b", '"open', '""', "(a OR b", "a)", "()", "***", "x".repeat(201), Array(21).fill("a").join(" ")])("refuses %j", (rule) => expect(parseQuery(rule).ok).toBe(false));
});

const NOW = Date.parse("2026-12-30T12:00:00Z"), iso = (minutes: number) => new Date(NOW - minutes * 60_000).toISOString();
const base = { id: "1", name: "n", active: true, created: iso(0) };
const kw = (query: string): Rule => ({ ...base, kind: "keyword", query }), price = (asset: "CC" | "CIPX", side: "above" | "below", value: number): Rule => ({ ...base, kind: "price", asset, side, value }), net = (minutes: number): Rule => ({ ...base, kind: "network", minutes });
const story = (id: string, title: string, minutes: number) => ({ id, title, description: "", host: "", published_at: iso(minutes) });
const good: Readings = { stories: { items: [story("a", "Canton vote passes", 30), story("b", "Canton vote opens", 25 * 60)], at: NOW, from: NOW - 26 * 3_600_000, failed: false }, prices: { CC: 0.0956, CIPX: 999.4, at: NOW - 60_000, failed: false }, ledger: { update: NOW - 70_000, at: NOW - 60_000, failed: false } };
const none: Readings = { stories: null, prices: null, ledger: null };

describe("checking alerts", () => {
  it("lists only matching stories from the last day", () => {
    expect(evaluate(kw("canton vote"), NOW, good)).toMatchObject({ state: "triggered", stories: [{ id: "a" }] });
    expect(evaluate(kw("treasury"), NOW, good)).toMatchObject({ state: "clear", stories: [] });
  });
  it("compares CC and CIPX with the limit, both ways", () => {
    expect(evaluate(price("CC", "above", 0.09), NOW, good).state).toBe("triggered");
    expect(evaluate(price("CC", "above", 0.1), NOW, good).state).toBe("clear");
    expect(evaluate(price("CIPX", "below", 1000), NOW, good).state).toBe("triggered");
    expect(evaluate(price("CIPX", "below", 999.4), NOW, good).state).toBe("clear");
  });
  it("measures the ledger's age when it was read", () => {
    expect(evaluate(net(5), NOW, good).state).toBe("clear");
    expect(evaluate(net(5), NOW, { ...none, ledger: { update: NOW - 6 * 60_000, at: NOW, failed: false } }).state).toBe("triggered");
  });
  it("says it can't check when a source is down, never triggered or clear", () => {
    for (const r of [kw("canton"), price("CC", "above", 1), net(5)]) expect(evaluate(r, NOW, none).state).toBe("unknown");
    const later = NOW + 60 * 60_000;
    for (const r of [kw("canton"), price("CC", "above", 1), net(5)]) { const o = evaluate(r, later, good); expect(o.state).toBe("unknown"); expect(o.reason).toContain("Dec 30"); }
    expect(evaluate(price("CC", "above", 1), NOW, { ...none, prices: { CC: null, CIPX: 1, at: NOW, failed: false } }).state).toBe("unknown");
  });
  it("notifies once per change, and never for a rule's first check", () => {
    const hit = evaluate(kw("canton vote"), NOW, good), clear = evaluate(kw("treasury"), NOW, good);
    expect(isNews(undefined, hit)).toBe(false);
    const seen = remember({}, "1", hit);
    expect(isNews(seen["1"], hit)).toBe(false);
    expect(isNews(seen["1"], { ...hit, stories: [story("c", "x", 1)] })).toBe(true);
    expect(isNews(remember({}, "1", clear)["1"], hit)).toBe(true);
    expect(remember(seen, "1", evaluate(kw("canton"), NOW, none))).toBe(seen);
  });
  it("validates new rules and drops damaged stored ones", () => {
    expect(checkDraft({ kind: "price", name: "x", asset: "CC", side: "above", value: NaN })).toBeTruthy();
    expect(checkDraft({ kind: "price", name: "x", asset: "CC", side: "above", value: -1 })).toBeTruthy();
    expect(checkDraft({ kind: "network", name: "x", minutes: 1 })).toBeTruthy();
    expect(checkDraft({ kind: "keyword", name: " ", query: "a" })).toBeTruthy();
    expect(readRules(JSON.stringify([kw("canton"), kw("again same id"), { ...kw("("), id: "2" }, { ...net(5), id: "3", minutes: "5" }, null, 4, { ...price("CC", "above", 1), id: "5", asset: "BTC" }])).map((r) => r.id)).toEqual(["1"]);
    expect(readRules("{bad")).toEqual([]);
  });
});

describe("Live Status lookup", () => {
  const hash = `1220${"ab".repeat(32)}`;
  it.each([
    [hash, { kind: "update", id: hash }], [` ${hash.toUpperCase()} `, { kind: "update", id: hash }], [`Cantex-validator-1::${hash}`, { kind: "party", id: `Cantex-validator-1::${hash}` }],
    ["128165", { kind: "round", id: "128165", round: 128165 }], ["128,165", { kind: "round", id: "128165", round: 128165 }], ["Round #42", { kind: "round", id: "42", round: 42 }],
  ])("recognises %s", (text, want) => expect(recognise(text)).toEqual(want));
  it.each(["", "hello", hash.slice(1), `${hash}0`, `::${hash}`, "name::1220abcd", `bad<name>::${hash}`, "12.5", "-3", "1,2", "9999999999"])("does not guess at %j", (text) => expect(recognise(text)).toBeNull());
  it("calls the network live only on a fresh reading of a moving ledger", () => {
    const fresh = { update: NOW - 5000, observed: NOW - 2000, stale: false };
    expect(networkState(fresh, false, NOW)).toBe("live");
    expect(networkState({ ...fresh, stale: true }, false, NOW)).toBe("delayed");
    expect(networkState(fresh, true, NOW)).toBe("delayed");
    expect(networkState(fresh, false, NOW + 10 * 60_000)).toBe("delayed");
    expect(networkState({ ...fresh, update: NOW - 10 * 60_000 }, false, NOW)).toBe("delayed");
    expect(networkState(null, true, NOW)).toBe("unavailable");
  });
});

describe("Governance", () => {
  const row = (title: string, extra = {}) => ({ title, source_type: "muse", published_at: iso(5), meta: {}, ...extra });
  it.each(["Canton revises synchronizer traffic charges under CIP-0104", "Canton Super Validators Unanimously Approve Post-Quantum Signing Change", "MahaWallet wins Featured App status in 13-0 Canton vote", "Canton committee provisionally backs gold"])("keeps “%s”", (t) => expect(isGovernanceStory(row(t))).toBe(true));
  it.each(["Lido DAO Sets January Vote on Validator Key Proposal", "Broadridge Launches Employee Share Pilot With Voting Rights Intact", "CIPX index rises", "Canton volumes grow", "Aster Governance Vote Continues"])("drops “%s”", (t) => expect(isGovernanceStory(row(t))).toBe(false));
  it("drops general crypto, code activity and undated rows", () => {
    expect(isGovernanceStory(row("Canton vote", { meta: { desk: "crypto" } }))).toBe(false);
    expect(isGovernanceStory(row("Canton vote", { source_type: "github" }))).toBe(false);
    expect(isGovernanceStory(row("Canton vote", { published_at: null }))).toBe(false);
  });
  it("reads the official table without inventing rows or links", () => {
    const list = parseCips("| Number| Layer | Title | Author| Type| Status|\n|---|---|---|---|---|---|\n| [cip-0047](cip-0047/cip-0047.md) |  | Featured App Activity Markers| Moritz Kiefer | Tokenomics   | Final |\n| cip-0023 |  | A | B thing...| Eric| Governance   | Withdrawn |\n| [cip-9](x) | | bad |");
    expect(list).toEqual([
      { id: "CIP-0047", title: "Featured App Activity Markers", author: "Moritz Kiefer", type: "Tokenomics", status: "Final", url: "https://github.com/canton-foundation/cips/blob/main/cip-0047/cip-0047.md" },
      { id: "CIP-0023", title: "A | B thing…", author: "Eric", type: "Governance", status: "Withdrawn", url: null },
    ]);
  });
});

describe("page addresses", () => {
  it("clear values the pages can't use, instead of passing them on", async () => {
    const [oracle, status, learn] = await Promise.all([import("@/routes/_dashboard.oracle"), import("@/routes/_dashboard.network-status"), import("@/routes/_dashboard.learn")]);
    const read = (r: { options: { validateSearch?: unknown } }, s: object) => ({ ...s, ...(r.options.validateSearch as (x: object) => object)(s) });
    expect(read(oracle.Route, { q: ["a"], tab: "projects" })).toEqual({ q: undefined, tab: undefined });
    expect(read(oracle.Route, { q: 42, tab: "repo" })).toEqual({ q: "42", tab: "repo" });
    expect(read(status.Route, { q: { a: 1 } })).toEqual({ q: undefined });
    expect(read(learn.Route, { guide: "nope" })).toEqual({ guide: undefined });
  });
});

describe("Oracle search", () => {
  const doc = (id: string, title: string, text = ""): Doc => ({ id, kind: "project", title, text, tags: "", href: `/registry/${id}`, note: "" });
  const index = buildIndex([doc("da", "Digital Asset", "Builds Daml"), doc("x", "Asset Hub", "A digital marketplace"), doc("y", "Copper", "Custody")]);
  it("needs every word, puts the exact name first and forgives one slip", () => {
    expect(search(index, "digital asset").map((d) => d.id)).toEqual(["da", "x"]);
    expect(search(index, "digital copper")).toEqual([]);
    expect(search(index, "coppre").map((d) => d.id)).toEqual(["y"]);
    expect(search(index, "<img onerror=1>")).toEqual([]);
  });
  it("highlights without building markup or a broken pattern", () => {
    expect(highlight("Digital <b>asset</b>", "asset")).toEqual(["Digital <b>", "asset", "</b>"]);
    expect(() => highlight("a(b", "(.*[")).not.toThrow();
  });
});

describe("API request log", () => {
  it.each([
    ["/api/public/v2/projects/digital-asset/repos", "/v2/projects/{projectId}/repos"], ["/api/public/v2/signals/sync", "/v2/signals/sync"], ["/api/public/v2/signals/f1vztge6", "/v2/signals/{signalId}"],
    ["/api/public/v2/export/data.json", "/v2/export/{format}"], ["/api/public/v2/signals/", "/v2/signals"], ["/api/public/v2/someone@example.com/csk_secret", UNKNOWN_ENDPOINT], ["/api/public/v2/me@example.com", UNKNOWN_ENDPOINT],
  ])("stores %s as %s", (path, want) => expect(endpointPattern(path)).toBe(want));
  it("logs V2 calls only, and only known error codes", () => {
    expect(isLoggedRequest("GET", "/api/public/v2/health")).toBe(true);
    expect(isLoggedRequest("OPTIONS", "/api/public/v2/health")).toBe(false);
    expect(isLoggedRequest("GET", "/api/public/v1/health")).toBe(false);
    expect(isLoggedRequest("GET", "/api/public/v2x")).toBe(false);
    expect(knownErrorCode({ error: { code: "not_found" } })).toBe("not_found");
    expect(knownErrorCode({ error: { code: "my@email" } })).toBeNull();
    expect(knownErrorCode({ error: { code: "toString" } })).toBeNull();
  });
  it("shows a quiet hour as zero", () => {
    const b = fillBuckets({ buckets: [{ at: "2026-12-30T10:00:00+00:00", requests: 3, errors: 1 }], unit: "hour" } as never, "24h", NOW);
    expect(b).toHaveLength(25);
    expect(b.at(-3)).toEqual({ at: "2026-12-30T10:00:00.000Z", requests: 3, errors: 1 });
    expect(b.at(-1)!.requests).toBe(0);
  });
  it("is one new migration nobody signed in or out can read", () => {
    const files = readdirSync("drizzle/migrations").filter((f) => f.includes("api_request_logs"));
    expect(files).toEqual(["0056_api_request_logs.sql"]);
    const sql = readFileSync(`drizzle/migrations/${files[0]}`, "utf8");
    expect(sql).toContain("ENABLE ROW LEVEL SECURITY");
    expect(sql).not.toMatch(/CREATE POLICY|GRANT[^;]*(anon|authenticated)|cron\./i);
    expect(existsSync("src/routes/api/telemetry.ts")).toBe(true);
  });
});

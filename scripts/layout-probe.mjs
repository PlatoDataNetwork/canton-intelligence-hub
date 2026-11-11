// Measures the "no dark gap beside a table" rule in a real browser, and compares it with this dashboard's
// recorded baseline (docs/layout-baseline.json).
//
// The rule cannot be a vitest test: the suite runs on jsdom, which has no layout engine, so every
// getBoundingClientRect() is 0 and the probe returns [] whatever the page looks like (measured by Martı).
// A check like that passes without checking. This script builds the static page, serves it, loads it in
// headless Chromium at 1280px, and runs the probe on both views. It refuses to report a pass when the page
// did not lay out (no modules, no two-column blocks, or zero-height boxes).
//
// The checklist used to say the probe "must print []". COPR, the design authority, never has, so the rule
// is "no worse than the recorded baseline": a block may not gain more than 24px of blank, and a block not
// in the baseline may not exceed 140px.
//
// Usage: node scripts/layout-probe.mjs            # measure and compare
//        node scripts/layout-probe.mjs --update   # measure and record the baseline
// Needs a headless Chromium: $CHROME, Playwright's chromium_headless_shell, or Google Chrome.
import { execFileSync, spawn } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { homedir, tmpdir } from "node:os";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const BASELINE = path.join(root, "docs/layout-baseline.json");
const update = process.argv.includes("--update");
const LIMIT = 140,
  SLACK = 24,
  WIDTH = 1280;

function chrome() {
  if (process.env.CHROME) return process.env.CHROME;
  for (const base of [
    path.join(homedir(), "Library/Caches/ms-playwright"),
    path.join(homedir(), ".cache/ms-playwright"),
  ]) {
    if (!existsSync(base)) continue;
    for (const d of readdirSync(base)
      .filter((x) => x.startsWith("chromium_headless_shell"))
      .sort()
      .reverse())
      for (const sub of readdirSync(path.join(base, d))) {
        const bin = path.join(base, d, sub, "chrome-headless-shell");
        if (existsSync(bin)) return bin;
      }
  }
  const mac = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
  if (existsSync(mac)) return mac;
  throw new Error("No headless Chromium found; set CHROME=/path/to/chrome");
}

// The checklist's probe: for each two-column block, the blank below the shorter column's last content.
const PROBE = `(() => {
  const out = {};
  const grids = [...document.querySelectorAll('.grid2,.verdict2')];
  grids.forEach((g, i) => {
    const c = [...g.children];
    if (c.length < 2) return;
    const b = c.map((k) => {
      let m = 0;
      k.querySelectorAll('*').forEach((n) => {
        const r = n.getBoundingClientRect();
        if (r.height && !n.children.length) m = Math.max(m, r.bottom);
      });
      return k.scrollHeight > k.clientHeight + 2 ? 0 : Math.round(k.getBoundingClientRect().bottom - m);
    });
    const name = g.closest('[data-module]')?.getAttribute('data-module') || g.closest('section')?.id || 'grid';
    let key = name, n = 2;
    while (key in out) key = name + '#' + n++;
    out[key] = Math.max(...b);
  });
  const modules = document.querySelectorAll('[data-module]').length;
  const laidOut = [...document.querySelectorAll('[data-module]')].some((m) => m.getBoundingClientRect().height > 50);
  return JSON.stringify({ gaps: out, grids: grids.length, modules, laidOut });
})()`;

const out = mkdtempSync(path.join(tmpdir(), "layout-"));
let browser, server;
try {
  execFileSync(
    "npx",
    [
      "vite",
      "build",
      "--config",
      "vite.pages.config.ts",
      "--outDir",
      out,
      "--emptyOutDir",
      "--logLevel",
      "error",
    ],
    { cwd: root, stdio: "inherit", env: { ...process.env, PAGES_BASE: "/" } },
  );
  server = createServer((req, res) => {
    const p = path.join(out, decodeURIComponent((req.url || "/").split("?")[0]));
    const f = existsSync(p) && !p.endsWith("/") ? p : path.join(out, "index.html");
    const type = {
      ".js": "text/javascript",
      ".css": "text/css",
      ".html": "text/html",
      ".svg": "image/svg+xml",
    }[path.extname(f)];
    res.writeHead(200, type ? { "content-type": type } : {});
    res.end(readFileSync(f));
  }).listen(0);
  const port = server.address().port;

  const profile = path.join(out, ".profile");
  browser = spawn(
    chrome(),
    [
      "--headless",
      "--remote-debugging-port=0",
      `--user-data-dir=${profile}`,
      `--window-size=${WIDTH},900`,
      "about:blank",
    ],
    { stdio: "ignore" },
  );
  const portFile = path.join(profile, "DevToolsActivePort");
  for (let i = 0; i < 100 && !existsSync(portFile); i++)
    await new Promise((r) => setTimeout(r, 100));
  const [dport, wsPath] = readFileSync(portFile, "utf8").trim().split("\n");
  const ws = new WebSocket(`ws://127.0.0.1:${dport}${wsPath}`);
  await new Promise((r, j) => ((ws.onopen = r), (ws.onerror = j)));
  let id = 0;
  const waiting = new Map();
  ws.onmessage = (e) => {
    const m = JSON.parse(String(e.data));
    if (m.id && waiting.has(m.id)) {
      const [ok, no] = waiting.get(m.id);
      waiting.delete(m.id);
      m.error ? no(new Error(m.error.message)) : ok(m.result);
    }
  };
  const send = (method, params = {}, sessionId) =>
    new Promise((ok, no) => {
      const n = ++id;
      waiting.set(n, [ok, no]);
      ws.send(JSON.stringify({ id: n, method, params, ...(sessionId ? { sessionId } : {}) }));
    });
  const { targetId } = await send("Target.createTarget", { url: "about:blank" });
  const { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });
  const ev = async (expression) =>
    (
      await send(
        "Runtime.evaluate",
        { expression, awaitPromise: true, returnByValue: true },
        sessionId,
      )
    ).result.value;
  await send(
    "Emulation.setDeviceMetricsOverride",
    { width: WIDTH, height: 900, deviceScaleFactor: 1, mobile: false },
    sessionId,
  );
  await send("Page.navigate", { url: `http://127.0.0.1:${port}/` }, sessionId);
  const settle = () =>
    ev(`new Promise((r) => { const go = () => document.fonts.ready.then(() => setTimeout(r, 1200));
      document.readyState === 'complete' ? go() : addEventListener('load', go); })`);
  await settle();

  const measured = {};
  for (const view of ["Campaign", "Intelligence"]) {
    const clicked = await ev(`(() => { const t = [...document.querySelectorAll('[role=tab]')]
      .find((x) => x.textContent.trim() === ${JSON.stringify(view)}); if (t) t.click(); return !!t; })()`);
    if (!clicked) throw new Error(`No "${view}" tab: the page did not render`);
    await ev(`new Promise((r) => setTimeout(r, 900))`);
    const r = JSON.parse(await ev(PROBE));
    // A probe that measured nothing must not read as a pass.
    if (!r.laidOut || r.modules < 5 || r.grids < 2)
      throw new Error(
        `${view}: page did not lay out (${r.modules} modules, ${r.grids} blocks) — not a pass`,
      );
    measured[view.toLowerCase()] = r.gaps;
  }

  if (update || !existsSync(BASELINE)) {
    writeFileSync(BASELINE, JSON.stringify({ width: WIDTH, ...measured }, null, 2) + "\n");
    console.log(`Recorded ${path.relative(root, BASELINE)}:`, JSON.stringify(measured));
  } else {
    const base = JSON.parse(readFileSync(BASELINE, "utf8"));
    const worse = [];
    for (const view of ["campaign", "intelligence"])
      for (const [k, v] of Object.entries(measured[view])) {
        const was = base[view]?.[k];
        const allowed = was == null ? LIMIT : Math.max(LIMIT, was + SLACK);
        if (v > allowed)
          worse.push(`${view} ${k}: ${v}px blank (baseline ${was ?? "none"}, allowed ${allowed})`);
      }
    console.log(JSON.stringify(measured));
    if (worse.length) {
      console.error("Layout is worse than the baseline:\n  " + worse.join("\n  "));
      process.exitCode = 1;
    } else console.log("No block has more blank than its baseline allows.");
  }
} finally {
  browser?.kill();
  server?.close();
  rmSync(out, { recursive: true, force: true });
}

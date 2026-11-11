// Measures the horizontal bars' three columns in a real browser: the label, the track and the value must
// not intersect, at 1280 and at 375.
//
// This cannot be a vitest test: the suite runs on jsdom, which has no layout engine, so every
// getBoundingClientRect() is 0 and any pixel assertion passes without checking. That is exactly how a
// label ended up drawn under its own bar in production. src/test/bars-columns.test.tsx covers what IS
// deterministic there (the geometry the component writes into the SVG); this covers the pixels.
//
// It refuses to report a pass when it found no bars to measure.
//
// Usage: node scripts/bars-probe.mjs
// Needs a headless Chromium: $CHROME, Playwright's chromium_headless_shell, or Google Chrome.
import { execFileSync, spawn } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { homedir, tmpdir } from "node:os";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const WIDTHS = [1280, 375];
// A hair of tolerance for sub-pixel rounding; a real collision is whole pixels.
const SLACK = 0.75;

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

// For every bar chart on the page: does any label cross into the track, and does any bar's right end
// reach the value? Measured in real pixels, which is the only way this bug is visible.
const PROBE = `(() => {
  const bad = [], seen = [];
  // svg.bars is the fixed component; the viewBox match also finds it on a dashboard that has not taken
  // the fix yet, so this script can audit the fleet as well as guard the template.
  document.querySelectorAll('svg.bars, svg[viewBox^="0 0 340 "]').forEach((svg) => {
    const rows = [...svg.querySelectorAll('g')];
    if (!rows.length) return;
    const where = svg.closest('[data-module]')?.getAttribute('data-module')
      || svg.closest('section')?.id
      || svg.closest('.panel,.card')?.querySelector('h2,h3')?.textContent?.trim().slice(0, 40)
      || 'bars';
    let n = 0;
    rows.forEach((g) => {
      const label = g.querySelector('text:not(.val)');
      const val = g.querySelector('text.val');
      const rects = [...g.querySelectorAll('rect')];
      if (!label || !val || rects.length < 2) return;
      const lb = label.getBoundingClientRect(), vb = val.getBoundingClientRect();
      const track = rects[0].getBoundingClientRect(), fill = rects[1].getBoundingClientRect();
      if (!track.width || !lb.height) return;
      // Horizontal bars only. Cols draws its labels BELOW the columns, so "label right of track left" is
      // meaningless there and reads as a collision on every single row. The discriminator is vertical
      // alignment: in a bar row the label shares the track's line.
      const sameLine = lb.top < track.bottom && lb.bottom > track.top;
      if (!sameLine) return;
      n++;
      const over = lb.right - track.left;
      if (over > ${SLACK}) bad.push({ where, row: label.textContent, what: 'label over track', px: +over.toFixed(1) });
      const hit = fill.right - vb.left;
      if (hit > ${SLACK}) bad.push({ where, row: label.textContent, what: 'bar over value', px: +hit.toFixed(1) });
      // The label must also still be readable: a near-invisible fill is how this shipped.
      const f = getComputedStyle(label).fill;
      if (f === 'rgb(0, 0, 0)') bad.push({ where, row: label.textContent, what: 'label fill is black', px: 0 });
    });
    if (n) seen.push({ where, rows: n });
  });
  return JSON.stringify({ bad, seen, charts: seen.length, rows: seen.reduce((a, s) => a + s.rows, 0) });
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
      `--window-size=${WIDTHS[0]},900`,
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
  await send("Page.navigate", { url: `http://127.0.0.1:${port}/` }, sessionId);
  const settle = () =>
    ev(`new Promise((r) => { const go = () => document.fonts.ready.then(() => setTimeout(r, 1200));
      document.readyState === 'complete' ? go() : addEventListener('load', go); })`);
  await settle();

  const bad = [];
  let charts = 0,
    rows = 0;
  for (const width of WIDTHS) {
    await send(
      "Emulation.setDeviceMetricsOverride",
      { width, height: 900, deviceScaleFactor: 1, mobile: width < 768 },
      sessionId,
    );
    for (const view of ["Campaign", "Intelligence", "Reporting"]) {
      const clicked = await ev(`(() => { const t = [...document.querySelectorAll('[role=tab]')]
        .find((x) => x.textContent.trim() === ${JSON.stringify(view)}); if (t) t.click(); return !!t; })()`);
      // Not every dashboard has every view; a missing tab is not a failure, an unmeasurable page is.
      if (!clicked) continue;
      await ev(`new Promise((r) => setTimeout(r, 900))`);
      const r = JSON.parse(await ev(PROBE));
      charts += r.charts;
      rows += r.rows;
      for (const b of r.bad) bad.push({ width, view, ...b });
    }
  }

  // A probe that measured nothing must not read as a pass.
  if (!charts || !rows)
    throw new Error(
      `No bar charts laid out (${charts} charts, ${rows} rows) — not a pass. Is the build rendering?`,
    );
  console.log(`Measured ${rows} bar rows in ${charts} charts across ${WIDTHS.join(" and ")}px.`);
  if (bad.length) {
    console.error("Columns overlap:");
    for (const b of bad)
      console.error(`  ${b.width}px ${b.view} · ${b.where} · "${b.row}" · ${b.what} by ${b.px}px`);
    process.exitCode = 1;
  } else console.log("No label, track or value overlaps another, at either width.");
} finally {
  browser?.kill();
  server?.close();
  rmSync(out, { recursive: true, force: true });
}

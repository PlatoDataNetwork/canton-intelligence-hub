// Builds the favicon set and the og:image from the first mark tile in src/dashboard.config.ts, the way
// COPR made its "Cu" tile: render a Geist Mono tile in headless Chromium, then size it with ImageMagick.
//
// Usage: node scripts/brand-icons.mjs [label]
//   label   tile text; defaults to config.mark[0]
// Needs: ImageMagick 7 (`magick`) and a headless Chromium: $CHROME, or Playwright's
// chromium_headless_shell (npx playwright install chromium-headless-shell), or Google Chrome.
// Writes: public/icon-512.png (also the og:image), public/apple-touch-icon.png (180),
//         public/favicon-32.png, public/favicon.ico (16/32/48).
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const cfgSrc = readFileSync(path.join(root, "src/dashboard.config.ts"), "utf8");
const label = process.argv[2] || /mark:\s*\[\s*"([^"]+)"/.exec(cfgSrc)?.[1];
if (!label) throw new Error("No label: pass one, or set mark in src/dashboard.config.ts");
// config.markFont puts the brand's own display face on the solid tile; the icons are that same tile, so
// they follow it. Without one the tile stays Geist Mono, as every dashboard's did before.
const mf = /markFont:\s*\{[^}]*?family:\s*"([^"]+)"[^}]*?url:\s*"([^"]+)"/s.exec(cfgSrc);
const face = mf ? { family: mf[1], url: mf[2], weight: "400" } : null;
const FAM = face ? face.family : "Geist Mono";
const FONT_URL = face
  ? face.url
  : "https://fonts.googleapis.com/css2?family=Geist+Mono:wght@600&display=block";
const WEIGHT = face ? "400" : "600";
// A brand that brings its own face brings its own colour: with markFont set the glyph takes the config
// accent, so the icon matches the solid header tile. Without one it stays near-white, as COPR's "Cu" is.
const accent = /accent:\s*\{[^}]*?dark:\s*"(#[0-9A-Fa-f]{3,8})"/s.exec(cfgSrc)?.[1];
const INK = face && accent ? accent : "#FAFAFA";

function chrome() {
  if (process.env.CHROME) return process.env.CHROME;
  const pw = path.join(homedir(), "Library/Caches/ms-playwright");
  const pwLinux = path.join(homedir(), ".cache/ms-playwright");
  for (const base of [pw, pwLinux]) {
    if (!existsSync(base)) continue;
    for (const d of readdirSync(base)
      .filter((x) => x.startsWith("chromium_headless_shell"))
      .sort()
      .reverse()) {
      for (const sub of readdirSync(path.join(base, d))) {
        const bin = path.join(base, d, sub, "chrome-headless-shell");
        if (existsSync(bin)) return bin;
      }
    }
  }
  const mac = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
  if (existsSync(mac)) return mac;
  throw new Error("No headless Chromium found; set CHROME=/path/to/chrome");
}

// Same look as the solid first tile in the header (.mark span:first-child), on the dark canvas.
// Escape for HTML, never strip. This used to drop `&` and `<` from the label, so a mark like "K&"
// rendered as "K" while the success line still printed "K&" — the tile and the log disagreed, and only
// the log was read. A label the tile cannot show must come out wrong loudly, not quietly.
const esc = (t) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;");
const size = label.length <= 2 ? 250 : label.length === 3 ? 190 : 150;
const html = `<!doctype html><html><head><meta charset="utf-8">
<link href="${FONT_URL}" rel="stylesheet">
<style>html,body{margin:0;background:transparent}
.t{box-sizing:border-box;width:488px;height:488px;margin:12px;border-radius:84px;background:#0A0A0A;border:5px solid rgba(255,255,255,.3);
display:grid;place-items:center;color:${INK};font:${WEIGHT} ${size}px/1 "${FAM}",ui-monospace,monospace;letter-spacing:-.04em}</style>
</head><body><div class="t">${esc(label)}</div></body></html>`;

const tmp = mkdtempSync(path.join(tmpdir(), "brand-"));

// Prove the font before drawing: it must load from Google Fonts, or Chromium silently falls back and the
// icon ships in the wrong face. document.fonts.check() returns true even for a font that does not exist,
// so the guard is a width measurement. For Geist Mono that is "iiii" against "WWWW": equal in a monospace
// face. A display face is proportional, so equality would be wrong there; instead the same string is
// measured in the face and in the fallback, and the two must differ — which they cannot if the face never
// arrived and the fallback is what drew both.
const probe = path.join(tmp, "font.html");
writeFileSync(
  probe,
  `<!doctype html><meta charset="utf-8"><link href="${FONT_URL}" rel="stylesheet">
<style>span{font:${WEIGHT} 100px "${FAM}", ${face ? "serif" : "ui-monospace, monospace"};white-space:pre}
#b{font-family:${face ? "serif" : "ui-monospace, monospace"}}</style>
<span id=i>${face ? "HAMBURGEFONS" : "iiii"}</span><span id=w>${face ? "HAMBURGEFONS" : "WWWW"}</span><span id=b>${face ? "HAMBURGEFONS" : "WWWW"}</span><pre id=out></pre>
<script>document.fonts.load('${WEIGHT} 100px "${FAM}"').then(()=>{const w=(id)=>document.getElementById(id).getBoundingClientRect().width;
document.getElementById("out").textContent=JSON.stringify({loaded:document.fonts.check('${WEIGHT} 100px "${FAM}"'),i:w("i"),w:w("w"),b:w("b")})})</script>`,
);
const dom = execFileSync(
  chrome(),
  ["--headless", "--disable-gpu", "--virtual-time-budget=8000", "--dump-dom", `file://${probe}`],
  { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] },
);
const font = JSON.parse(/<pre id="out">([^<]*)/.exec(dom)?.[1] || "{}");
const faceOk = face
  ? font.loaded && font.i && font.b && Math.abs(font.i - font.b) > 1
  : font.loaded && font.i && font.i === font.w;
if (!faceOk) {
  throw new Error(
    `${FAM} did not load (${JSON.stringify(font)}); no icons written. Check the network and rerun.`,
  );
}
const page = path.join(tmp, "tile.html");
const shot = path.join(tmp, "tile.png");
writeFileSync(page, html);
execFileSync(chrome(), [
  "--headless",
  "--disable-gpu",
  "--hide-scrollbars",
  "--force-device-scale-factor=1",
  "--default-background-color=00000000",
  "--window-size=512,512",
  "--virtual-time-budget=6000",
  `--screenshot=${shot}`,
  `file://${page}`,
]);

const pub = (f) => path.join(root, "public", f);
const magick = (...a) => execFileSync("magick", a);
magick(shot, "-strip", pub("icon-512.png"));
magick(shot, "-resize", "180x180", "-strip", pub("apple-touch-icon.png"));
magick(shot, "-resize", "32x32", "-strip", pub("favicon-32.png"));
magick(shot, "-define", "icon:auto-resize=48,32,16", pub("favicon.ico"));
console.log(
  `"${label}" tile → public/icon-512.png, apple-touch-icon.png, favicon-32.png, favicon.ico`,
);

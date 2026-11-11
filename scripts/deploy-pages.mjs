// Publishes the static preview to GitHub Pages: builds dist-pages/ locally (vite.pages.config.ts), then
// commits that folder as the content of the gh-pages branch and pushes it (a normal push, never --force).
// Pages serves https://<owner>.github.io/<repo>/ from that branch.
// Usage: node scripts/deploy-pages.mjs          (PAGES_BASE=/other-path/ to change the sub-path)
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const run = (cmd, args, cwd = root) =>
  execFileSync(cmd, args, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] }).trim();

const remote = run("git", ["remote", "get-url", "origin"]);
const repo = /[/:]([^/]+?)(?:\.git)?$/.exec(remote)?.[1];
process.env["PAGES_BASE"] ??= `/${repo}/`;
console.log(`Building the preview for ${process.env["PAGES_BASE"]} …`);
execFileSync("npx", ["vite", "build", "--config", "vite.pages.config.ts"], {
  cwd: root,
  stdio: "inherit",
});

const dist = path.join(root, "dist-pages");
writeFileSync(path.join(dist, ".nojekyll"), "");
// Unknown paths fall back to the app (the dashboard uses #hash links only, so this is a safety net).
cpSync(path.join(dist, "index.html"), path.join(dist, "404.html"));

const tmp = mkdtempSync(path.join(tmpdir(), "gh-pages-"));
const hasBranch = run("git", ["ls-remote", "--heads", "origin", "gh-pages"]) !== "";
if (hasBranch)
  run("git", ["clone", "--quiet", "--depth", "1", "--branch", "gh-pages", remote, tmp], tmp);
else {
  run("git", ["init", "--quiet"], tmp);
  run("git", ["checkout", "--quiet", "--orphan", "gh-pages"], tmp);
  run("git", ["remote", "add", "origin", remote], tmp);
}
for (const f of readdirSync(tmp)) if (f !== ".git") rmSync(path.join(tmp, f), { recursive: true });
cpSync(dist, tmp, { recursive: true });

const source = run("git", ["rev-parse", "--short", "HEAD"]);
run("git", ["config", "user.name", run("git", ["config", "user.name"])], tmp);
run("git", ["config", "user.email", run("git", ["config", "user.email"])], tmp);
run("git", ["add", "-A"], tmp);
if (!run("git", ["status", "--porcelain"], tmp))
  console.log("Nothing changed since the last deploy.");
else {
  run("git", ["commit", "--quiet", "-m", `Preview build of ${source}`], tmp);
  run("git", ["push", "--quiet", "origin", "gh-pages"], tmp);
  console.log(`Pushed gh-pages (build of ${source}).`);
}
if (existsSync(tmp)) rmSync(tmp, { recursive: true });

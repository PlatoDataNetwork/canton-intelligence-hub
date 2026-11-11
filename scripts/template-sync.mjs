// Brings a dashboard built from the template up to a newer template commit.
//
// Every dashboard records the template commit it was built from in template.json. The engine paths listed
// there (src/dash, routes, tests, scripts, docs, skills, CLAUDE.md…) are identical in every dashboard, so
// an update replaces them wholesale. The company's own files are never touched: src/dashboard.config.ts,
// src/dashboard.content.ts, src/dashboard.data.json, src/dashboard.gaps.json, public/, README.md, the seed
// migration, package.json, src/start.ts (Lovable writes its Supabase auth middleware there) and docs/ apart
// from the template's three docs listed in the engine (docs/screenshots/ holds each dashboard's own pictures).
//
// It never overwrites work silently:
// - An engine file whose content the template never shipped at that path was changed in this repo. The
//   sync stops and names it before touching anything. Move the change into the template, or pass
//   --overwrite <path> for each file you accept losing.
// - AGENTS.md keeps this repo's <!-- LOVABLE:BEGIN/END --> block and everything from <!-- COMPANY --> down;
//   only the template rules between them are replaced. If the file has its own text below the Lovable block
//   and no COMPANY marker yet, the sync stops: put the marker above this dashboard's own section first.
//
// Usage (run in the dashboard repo, clean working tree):
//   node scripts/template-sync.mjs            # show what changed since the recorded commit
//   node scripts/template-sync.mjs --apply    # copy the engine paths from template/main and record it
//   node scripts/template-sync.mjs --apply --ref <commit|tag> [--overwrite <path>]...
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";

const git = (...a) =>
  execFileSync("git", a, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
const tryGit = (...a) => {
  try {
    return git(...a);
  } catch {
    return null;
  }
};
const fail = (m) => {
  console.error("\n" + m);
  process.exit(1);
};
const args = process.argv.slice(2);
const overwrite = new Set(args.flatMap((a, i) => (args[i - 1] === "--overwrite" ? [a] : [])));
const apply = args.includes("--apply");
const ref = args.includes("--ref") ? args[args.indexOf("--ref") + 1] : "template/main";
const meta = JSON.parse(readFileSync("template.json", "utf8"));

if (!git("remote").split("\n").includes("template"))
  git("remote", "add", "template", `https://github.com/${meta.template}.git`);
// The template remote is for fetching only: a dashboard's commits never go into the template by reflex.
git("remote", "set-url", "--push", "template", "no_push");
git("fetch", "--quiet", "template");
// Always the commit: `rev-parse <annotated tag>` alone returns the tag object (v1.3.1 → 1c6c866…, not the
// commit e923d87…), and a tag-object sha in template.json breaks every later diff.
const to = git("rev-parse", "--verify", `${ref}^{commit}`);
if (git("cat-file", "-t", to) !== "commit") throw new Error(`${ref} → ${to} is not a commit`);
const engine = JSON.parse(git("show", `${to}:template.json`)).engine;
const from = meta.commit;

console.log(
  `Template ${meta.template}: ${from ? from.slice(0, 7) : "(none recorded)"} → ${to.slice(0, 7)}`,
);
if (from) {
  console.log(git("log", "--oneline", `${from}..${to}`) || "(no new template commits)");
  console.log(git("diff", "--stat", from, to, "--", ...engine, "AGENTS.md", "package.json"));
  const start = git("diff", "--stat", from, to, "--", "src/start.ts");
  if (start)
    console.log(
      "src/start.ts changed in the template; it is this repo's file, so merge it by hand.",
    );
}
// Engine files this repo changed: content the template never shipped at that path, at any commit.
const tree = (rev) =>
  new Map(
    (git("ls-tree", "-r", rev, "--", ...engine) || "")
      .split("\n")
      .filter(Boolean)
      .map((l) => [l.slice(l.indexOf("\t") + 1), l.split(/\s+/)[2]]),
  );
const here = tree("HEAD"),
  there = tree(to);
const gone = from
  ? git("diff", "--name-only", "--diff-filter=D", from, to, "--", ...engine)
      .split("\n")
      .filter((f) => f && here.has(f))
  : [];
const shipped = (f) =>
  new Set(
    git("log", "--format=%H", to, "--", f)
      .split("\n")
      .filter(Boolean)
      .map((c) => tryGit("rev-parse", `${c}:${f}`)),
  );
const local = [...here]
  .filter(([f, blob]) => (there.has(f) ? there.get(f) !== blob : gone.includes(f)))
  .filter(([f, blob]) => !shipped(f).has(blob))
  .map(([f]) => f);
const blocked = local.filter((f) => !overwrite.has(f));
if (local.length) {
  console.log("\nEngine files changed in this repo (the template never shipped this content):");
  for (const f of local) console.log(`  ${overwrite.has(f) ? "overwrite" : "KEEP     "} ${f}`);
}

// AGENTS.md: this repo's Lovable block + the template's rules + this repo's COMPANY section.
const LOVABLE = "<!-- LOVABLE:END -->",
  COMPANY = "<!-- COMPANY -->";
const after = (t, m) => t.slice(t.indexOf(m) + m.length);
const before = (t, m) => (t.includes(m) ? t.slice(0, t.indexOf(m)) : t);
const mine = readFileSync("AGENTS.md", "utf8");
const theirs = git("show", `${to}:AGENTS.md`);
let agents = null,
  agentsBlock = null;
if (mine.includes(LOVABLE) && theirs.includes(LOVABLE)) {
  let company = null;
  if (mine.includes(COMPANY)) company = mine.slice(mine.indexOf(COMPANY));
  else {
    const old = from ? tryGit("show", `${from}:AGENTS.md`) : null;
    const rest = after(mine, LOVABLE).trim();
    if (old?.includes(LOVABLE) && rest === after(old, LOVABLE).trim())
      company = theirs.includes(COMPANY) ? theirs.slice(theirs.indexOf(COMPANY)) : "";
    else
      agentsBlock =
        "AGENTS.md has no <!-- COMPANY --> marker, and the text below <!-- LOVABLE:END --> is not the\n" +
        "recorded template's. Put a line <!-- COMPANY --> above this dashboard's own section (everything from\n" +
        "it down is kept; at the end of the file if it has none), commit, and run the sync again. Nothing was\n" +
        "changed.";
  }
  if (company != null)
    agents =
      mine.slice(0, mine.indexOf(LOVABLE) + LOVABLE.length) +
        before(after(theirs, LOVABLE), COMPANY).replace(/\s*$/, "\n\n") +
        company || "";
}
if (agentsBlock && !apply) console.log("\n" + agentsBlock);

if (!apply) {
  console.log("\nDry run. Re-run with --apply to copy the engine paths.");
  process.exit(0);
}
if (git("status", "--porcelain")) throw new Error("Commit or stash local changes first.");
// Every check before any write: a refused sync leaves the repo exactly as it was.
if (blocked.length)
  fail(
    `Refusing to overwrite ${blocked.length} engine file(s) changed in this repo: ${blocked.join(", ")}.\n` +
      "Move the change into the template, or re-run with --overwrite <path> for each file you accept losing.",
  );
if (agentsBlock) fail(agentsBlock);

// Remove engine files the template deleted, then check out the new versions. Files that only this repo
// has inside an engine path are left alone.
for (const f of gone) git("rm", "-q", "--ignore-unmatch", f);
git("checkout", to, "--", ...engine);
if (agents != null) writeFileSync("AGENTS.md", agents);

const next = JSON.parse(git("show", `${to}:template.json`));
// Last line of defence: never record anything but a commit sha.
if (!/^[0-9a-f]{40}$/.test(to) || git("cat-file", "-t", to) !== "commit")
  throw new Error(`Refusing to record ${to} in template.json: not a commit`);
writeFileSync(
  "template.json",
  JSON.stringify({ ...next, commit: to, synced: new Date().toISOString().slice(0, 10) }, null, 2) +
    "\n",
);
const deps = from ? git("diff", from, to, "--", "package.json") : "";
console.log(
  `\nApplied ${next.version} (${to.slice(0, 7)}).` +
    (deps
      ? "\npackage.json changed in the template: merge its dependency changes by hand, then bun install."
      : ""),
);
console.log("Next: npx tsc --noEmit && npm test && npm run build, check both views, then commit.");

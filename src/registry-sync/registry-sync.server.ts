// Daily check of the official Canton directory and CC Tools for companies missing from the Registry.
// New companies are stored in `registry_additions`; the Registry merges them at load time.
import known from "./known.json";
import { buildCctoolsProject, buildOfficialProject, norm, domainOf, parseOfficialModals, cctoolsSlugs, type Candidate } from "./registry-parse";

const UA = { "User-Agent": "Mozilla/5.0 (compatible; CantonSignals registry check)" };
const OFFICIAL = "https://www.cantonecosystem.com/";
// Runs after the scheduler has its answer (see the route), so slow directories get time to respond.
const BUDGET_MS = 22_000;

async function text(url: string, ms = 2500) {
  const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(ms) });
  if (!r.ok) throw new Error(`${new URL(url).host} HTTP ${r.status}`);
  return r.text();
}

export async function runRegistrySync() {
  const t0 = Date.now();
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: existing } = await supabaseAdmin.from("registry_additions").select("id,name,project");
  const ids = new Set<string>(known.ids), names = new Set<string>(known.names), doms = new Set<string>(known.domains);
  // Companies deliberately excluded from the Registry stay blocked even if a directory still lists them.
  for (const b of (known as { blocked?: string[] }).blocked ?? []) ids.add(b);
  for (const e of existing ?? []) { ids.add(e.id); names.add(norm(e.name)); const d = domainOf((e.project as { domain?: string })?.domain); if (d) doms.add(d); }
  const isKnown = (c: { id: string; name: string; domain?: string | undefined }) => ids.has(c.id) || names.has(norm(c.name)) || (!!c.domain && doms.has(c.domain));

  const run = { official_seen: 0, cctools_seen: 0, added: 0, pending: 0, error: null as string | null };
  const rows: { id: string; source: string; name: string; project: unknown; last_seen: string }[] = [];
  const now = new Date().toISOString();
  const errors: string[] = [];

  // Official directory: paginated Webflow list, ~100 companies per page.
  // Both official sources start together so an official-site delay cannot starve CC Tools.
  const [pages, ccSitemap] = await Promise.all([
    Promise.allSettled([1, 2, 3, 4, 5, 6].map((n) => text(`${OFFICIAL}?f30afd7b_page=${n}`, 8000))),
    text("https://cctools.network/sitemap.xml", 12_000).then(value => ({ ok: true as const, value }), error => ({ ok: false as const, error })),
  ]);
  const official: Candidate[] = [];
  const seen = new Set<string>();
  for (const p of pages) {
    if (p.status === "rejected") { errors.push(String(p.reason?.message ?? p.reason)); continue; }
    for (const c of parseOfficialModals(p.value)) if (!seen.has(c.id)) { seen.add(c.id); official.push(c); }
  }
  run.official_seen = official.length;
  for (const c of official) if (!isKnown(c)) { rows.push({ id: c.id, source: "canton.network", name: c.name, project: buildOfficialProject(c, now), last_seen: now }); ids.add(c.id); names.add(norm(c.name)); }

  // CC Tools: ecosystem slugs from the sitemap, then each new profile's JSON-LD.
  try {
    if (!ccSitemap.ok) throw ccSitemap.error;
    const slugs = cctoolsSlugs(ccSitemap.value);
    run.cctools_seen = slugs.length;
    const fresh = slugs.filter((s) => !ids.has(s));
    const batch = fresh.slice(0, 12);
    const left = BUDGET_MS - (Date.now() - t0);
    const pagesCc = left > 600 ? await Promise.allSettled(batch.map((s) => text(`https://cctools.network/ecosystem/${s}`, Math.min(8000, left - 300)).then((h) => ({ s, h })))) : [];
    let done = 0;
    for (const p of pagesCc) {
      if (p.status !== "fulfilled") continue;
      done++;
      const proj = buildCctoolsProject(p.value.s, p.value.h, now);
      if (!proj) { ids.add(p.value.s); continue; }
      if (isKnown({ id: proj.id, name: proj.name, domain: proj.domain })) continue;
      rows.push({ id: proj.id, source: "cctools.network", name: proj.name, project: proj, last_seen: now });
      ids.add(proj.id); names.add(norm(proj.name)); if (proj.domain) doms.add(proj.domain);
    }
    run.pending = fresh.length - done;
  } catch (e) { errors.push(e instanceof Error ? e.message : String(e)); }

  if (rows.length) {
    const { error } = await supabaseAdmin.from("registry_additions").upsert(rows as never, { onConflict: "id", ignoreDuplicates: true });
    if (error) errors.push("store failed");
    else run.added = rows.length;
  }
  run.error = errors.length ? errors.join("; ").slice(0, 500) : null;
  await supabaseAdmin.from("registry_sync_runs").insert({ ...run, ok: !errors.length });
  return run;
}

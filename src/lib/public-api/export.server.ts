import TurndownService from "turndown";
import { publicDb } from "@/lib/server/public-db";
import { parseIndex } from "@/developers/data";
import { feedSlug } from "@/lib/feed-slug";
import { hasArticleBody } from "@/lib/feed-publication";
import { HOME } from "./core";
import { findProject, listProjects, projectDetail, projectOwners, projectRepos, projectSources, SNAPSHOT_AT } from "./data";
import { parseExport, type ExportRecord, type Silo } from "./export";

type Row = Record<string, unknown>;
const obj = (v: unknown): Row => v && typeof v === "object" && !Array.isArray(v) ? v as Row : {};
const rows = (v: unknown): Row[] => Array.isArray(v) ? v.map(obj) : [];
const text = (v: unknown) => typeof v === "string" ? v : "";
const md = new TurndownService({ headingStyle: "atx", codeBlockStyle: "fenced" });
md.remove(["script", "style", "iframe"]);
const CATALOGS = ["core-2026", "deepdives-2026", "library-2026", "rwa-2026", "validators-2026", "editorial-2026"];

export async function collectExport(request: Request, opts: ReturnType<typeof parseExport>) {
  // The internal project-- address refuses static files, so read them from the public one.
  const requested = new URL(request.url);
  const origin = requested.hostname.startsWith("project--") ? HOME : requested.origin;
  const { refreshDirectory, refreshGithub } = await import("./live-snapshot.server");
  if (opts.silos.some((s) => ["registry", "sources", "github"].includes(s))) await refreshDirectory();
  const db = publicDb();
  const load = async (path: string, html = false): Promise<unknown> => {
    const res = await fetch(origin + path, { signal: AbortSignal.any([request.signal, AbortSignal.timeout(15000)]) });
    if (!res.ok) throw new Error(`Public dataset unavailable: ${path} (${res.status})`);
    return html ? res.text() : res.json();
  };
  const record = (silo: Silo, r: Row, snapshot: string | null = SNAPSHOT_AT): ExportRecord => ({
    id: text(r["id"]) || text(r["project_id"]) || text(r["url"]), silo,
    title: text(r["title"]) || text(r["name"]) || silo,
    url: text(r["url"]) || text(r["website"]) || `https://canton.w3ai.io/${silo === "registry" ? "registry" : silo}`,
    content_markdown: text(r["markdown"]) || text(r["description"]) || text(r["desc"]) || JSON.stringify(r, null, 2),
    published_at: text(r["published_at"]) || null, source_urls: /^https?:\/\//.test(text(r["url"])) ? [text(r["url"])] : [], snapshot_at: snapshot, data: r,
  });
  const datasets: Record<string, { records: ExportRecord[]; next_page: number | null; snapshot_at: string | null; unavailable_reason: string | null }> = {};
  // Bounded pages are independent of request quotas; download subsequent pages without a usage cap.
  // Datasets load in parallel; one unreadable dataset is reported via unavailable_reason instead of failing the whole file.
  await Promise.all(opts.silos.map(async (silo) => { try {
    let all: ExportRecord[] = [], alreadyPaged = false, hasMore = false, unavailableReason: string | null = null;
    if (["registry", "sources", "github"].includes(silo)) {
      const total = listProjects({ limit: 100 }).total;
      if (silo === "github") {
        // Only the accounts on this page of the export are loaded.
        const matching: string[][] = [];
        for (let page = 1; page <= Math.ceil(total / 100); page++) for (const s of listProjects({ page, limit: 100, q: opts.q }).data) { const p = findProject(s.project_id); if (p) matching.push(projectOwners(p)); }
        const from = (opts.page - 1) * opts.limit;
        await refreshGithub(matching.slice(from, from + opts.limit).flat());
      }
      for (let page = 1; page <= Math.ceil(total / 100); page++) {
        for (const summary of listProjects({ page, limit: 100, q: opts.q }).data) {
          const p = findProject(summary.project_id);
          if (!p) continue;
          const data = silo === "registry" ? projectDetail(p) : silo === "sources" ? { ...summary, sources: projectSources(p) } : { ...summary, accounts: projectRepos(p) };
          const r = record(silo, { ...data, id: p.id, title: p.title, url: `https://canton.w3ai.io/registry/${p.id}` });
          r.source_urls = projectSources(p).map(s => s.url).filter(s => /^https?:\/\//.test(s));
          all.push(r);
        }
      }
    } else if (silo === "signals") {
      let query = db.from("feed_items").select("id,url,title,description,host,source_type,project_ids,published_at,fetched_at,meta").neq("source_type", "github").order("published_at", { ascending: false, nullsFirst: false }).order("id");
      if (opts.since) query = query.gte("published_at", opts.since);
      if (opts.q) query = query.ilike("title", `%${opts.q.replace(/[%_]/g, "")}%`);
      const start = (opts.page - 1) * opts.limit;
      const { data, error } = await query.range(start, start + opts.limit);
      if (error) throw new Error("Signal archive is unavailable.");
      hasMore = (data?.length ?? 0) > opts.limit;
      const selected = rows(data).slice(0, opts.limit);
      const urls = selected.map(r => text(r["url"]));
      const articles = urls.length ? await db.from("feed_articles").select("url,article").eq("status", "ok").in("url", urls) : { data: [], error: null };
      if (articles.error) throw new Error("Published article content is unavailable.");
      const ready = new Map(rows(articles.data).filter(r => hasArticleBody(r["article"])).map(r => [text(r["url"]), obj(r["article"])]));
      for (const r of selected) {
        const article = ready.get(text(r["url"]));
        const item = record(silo, { ...r, markdown: article?.["markdown"] ?? text(r["description"]), url: `https://canton.w3ai.io/signals/${feedSlug(text(r["title"]))}` }, text(r["fetched_at"]) || null);
        item.source_urls = [...new Set([text(article?.["sourceUrl"]), text(r["url"])].filter(u => /^https?:\/\//.test(u)))];
        item.data = article ? { ...r, article, content_status: "full_article", full_article_available: true } : { ...r, content_status: "archived_summary_only", full_article_available: false };
        all.push(item);
      }
      // A remix can have an empty live archive. Preserve the approved published snapshot,
      // explicitly as metadata/summary only, never inventing missing full article content.
      const archiveCount = !data?.length ? await db.from("feed_items").select("id", { count: "exact", head: true }).neq("source_type", "github") : null;
      if (archiveCount?.error) throw new Error("Signal archive count is unavailable.");
      if (archiveCount?.count === 0) {
        const { default: snapshot } = await import("@/lib/published-intel-snapshot");
        const archive = rows(snapshot).filter(r => r["source_type"] !== "github");
        const filtered = archive.filter(r => !opts.q || text(r["title"]).toLowerCase().includes(opts.q.toLowerCase())).filter(r => !opts.since || text(r["published_at"]) >= opts.since)
          .sort((a, b) => (Date.parse(text(b["published_at"])) || 0) - (Date.parse(text(a["published_at"])) || 0) || text(a["id"]).localeCompare(text(b["id"])));
        hasMore = filtered.length > start + opts.limit;
        all = filtered.slice(start, start + opts.limit).map(r => {
          const item = record(silo, { ...r, url: `https://canton.w3ai.io/signals/${feedSlug(text(r["title"]))}` }, text(r["fetched_at"]) || null);
          item.source_urls = /^https?:\/\//.test(text(r["url"])) ? [text(r["url"])] : [];
          item.data = { ...r, content_status: "archived_summary_only", full_article_available: false };
          return item;
        });
      }
      alreadyPaged = true;
    } else if (silo === "research" || silo === "showcase") {
      const lists = await Promise.all((silo === "showcase" ? ["spotlights"] : CATALOGS).map(name => load(`/canton/research/${name}.json`)));
      all = [...new Map(lists.flatMap(rows).map(r => [text(r["id"]), r])).values()].map(r => record(silo, { ...r, url: `https://canton.w3ai.io/research/${text(r["id"])}` }));
    } else if (silo === "calendar") {
      const response = await fetch(origin + "/api/public/calendar-events", { signal: AbortSignal.any([request.signal, AbortSignal.timeout(15000)]) });
      if (response.status === 503) unavailableReason = "No readable calendar snapshot is available in this project yet.";
      else {
        if (!response.ok) throw new Error("Calendar dataset is unavailable.");
        const snapshot = obj(await response.json());
        all = rows(snapshot["events"]).map(r => record(silo, r, text(snapshot["checkedAt"]) || null));
      }
    } else {
      const paths: Partial<Record<Silo, string>> = { developers: "developers/index", validators: "validators-startup", network: "explorer-startup", relationships: "registry" };
      const path = paths[silo];
      if (!path) throw new Error("Unknown dataset.");
      const snapshot = obj(await load(`/canton/data/${path}.json`));
      const stamp = text(snapshot["capturedAt"]) || text(snapshot["generated_at"]) || text(snapshot["generated"]) || null;
      if (silo === "developers") all = parseIndex(snapshot as unknown as Parameters<typeof parseIndex>[0]).rows.map(r => record(silo, { ...r, url: `https://canton.w3ai.io/developers/${text(r["id"])}` }, stamp));
      if (silo === "network") all = [record(silo, { id: "chain-snapshot", title: "Canton Network observations", ...obj(snapshot["data"]) }, stamp)];
      if (silo === "validators") all = (Array.isArray(snapshot["validators"]) ? snapshot["validators"] : []).map((v: unknown) => {
        const a = Array.isArray(v) ? v : [];
        return record(silo, { id: text(a[0]), name: text(a[0]).split("::")[0], sponsor: text(a[1]), observation: v, column_schema: ["party_id", "sponsor", "first_round", "last_round", "missed_rounds", "version", "created_at", "last_active_at"] }, stamp);
      });
      if (silo === "relationships") all = rows(snapshot["relationships"]).map(r => record(silo, { ...r, id: `${text(r["a"])}:${text(r["b"])}:${text(r["kind"])}`, title: `${text(r["a"])} → ${text(r["b"])}`, nodes: [text(r["a"]), text(r["b"])].map(id => { const p = findProject(id); return p ? projectDetail(p) : { project_id: id }; }) }, stamp));
    }
    if (!alreadyPaged) {
      all = all.filter(r => !opts.q || `${r.title} ${r.content_markdown}`.toLowerCase().includes(opts.q.toLowerCase())).filter(r => !opts.since || Boolean(r.published_at && r.published_at >= opts.since));
      const start = (opts.page - 1) * opts.limit;
      hasMore = all.length > start + opts.limit;
      all = all.slice(start, start + opts.limit);
    }
    if (silo === "research" || silo === "showcase") {
      for (let i = 0; i < all.length; i += 6) await Promise.all(all.slice(i, i + 6).map(async r => {
        const data = obj(r.data);
        const path = text(data["file"]);
        // Editorial reports keep their text inline as sections instead of a separate HTML file.
        if (!path && Array.isArray(data["sections"])) {
          r.content_markdown = rows(data["sections"]).map(s => `${text(s["heading"]) ? `## ${text(s["heading"])}\n\n` : ""}${text(s["text"])}`).join("\n\n");
          r.source_urls = [...new Set(rows(data["sources"]).map(s => text(s["url"])).filter(u => /^https?:\/\//.test(u)))];
          return;
        }
        // A missing or unreadable report body keeps the catalog summary rather than failing the export.
        if (!/^research\/[a-zA-Z0-9_./-]+\.html$/.test(path) || path.includes("..")) return;
        try { r.content_markdown = md.turndown(String(await load(`/canton/${path}`, true))); } catch { return; }
        r.source_urls = [...new Set([...r.content_markdown.matchAll(/\]\((https?:\/\/[^\s)]+)\)/g)].map(m => m[1]).filter((u): u is string => Boolean(u)))];
      }));
    }
    datasets[silo] = { records: all, next_page: hasMore ? opts.page + 1 : null, snapshot_at: all[0]?.snapshot_at ?? null, unavailable_reason: unavailableReason };
  } catch (e) {
    if (request.signal.aborted) throw e;
    console.error("Export dataset unavailable", silo, e instanceof Error ? e.message : "Unknown failure");
    datasets[silo] = { records: [], next_page: null, snapshot_at: null, unavailable_reason: "This dataset could not be read right now; retry later." };
  } }));
  // Keep the caller's dataset order.
  return Object.fromEntries(opts.silos.filter(s => datasets[s]).map(s => [s, datasets[s]!]));
}
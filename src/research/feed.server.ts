/* Canton Signal Feed — bounded, rotating web discovery across the project registry.
   Only sources tied to Canton Network or a registry company survive relevance checks. */

import { searchYou, type ResearchSource } from "./youcom.server";

export type FeedProject = { id: string; name: string; website: string };
export type FeedItem = ResearchSource & { projectIds: string[] };
export const FEED_BATCH_SIZE = 18;

function cleanHost(value: string) {
  try {
    return new URL(value).hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    return "";
  }
}

function canonicalUrl(value: string) {
  try {
    const url = new URL(value);
    url.hash = "";
    url.search = "";
    return url.href.replace(/\/$/, "").toLowerCase();
  } catch {
    return value.toLowerCase();
  }
}

function textOf(source: Pick<ResearchSource, "title" | "description">) {
  return `${source.title} ${source.description}`.toLowerCase();
}

export function isCantonNetworkStory(source: Pick<ResearchSource, "title" | "description" | "host" | "url">) {
  if (/(^|\.)canton\.network$/i.test(source.host)) return true;
  const text = `${source.title} ${source.description} ${source.url}`;
  return /canton\s+(?:network|coin|protocol)|canton\.network/i.test(text);
}

/** Match exact registry names in a Canton context, or any article on a company's own site. */
export function matchingFeedProjects(source: ResearchSource, projects: FeedProject[]) {
  const text = textOf(source);
  const canton = isCantonNetworkStory(source);
  return projects
    .filter((project) => {
      const website = cleanHost(project.website);
      if (website && (source.host === website || source.host.endsWith(`.${website}`))) return true;
      const name = project.name.trim().toLowerCase();
      return canton && name.length >= 3 && text.includes(name);
    })
    .map((project) => project.id);
}

/** A cursor walks the complete registry; wrapping means no company is permanently skipped. */
export function selectFeedProjects(projects: FeedProject[], cursor: number, batchSize = FEED_BATCH_SIZE) {
  if (!projects.length) return [];
  const size = Math.max(1, Math.min(batchSize, projects.length));
  const start = ((Math.floor(cursor) % projects.length) + projects.length) % projects.length;
  return Array.from({ length: size }, (_, index) => projects[(start + index) % projects.length]!);
}

export function mergeFeedItems(items: FeedItem[]) {
  const merged = new Map<string, FeedItem>();
  for (const item of items) {
    const key = canonicalUrl(item.url);
    const previous = merged.get(key);
    if (!previous) {
      merged.set(key, { ...item, projectIds: [...new Set(item.projectIds)] });
      continue;
    }
    merged.set(key, {
      ...previous,
      title: previous.title.length >= item.title.length ? previous.title : item.title,
      description: previous.description.length >= item.description.length ? previous.description : item.description,
      age: previous.age || item.age,
      favicon: previous.favicon || item.favicon,
      projectIds: [...new Set([...previous.projectIds, ...item.projectIds])],
    });
  }
  return [...merged.values()].sort((a, b) => Date.parse(b.age || "") - Date.parse(a.age || "") || a.title.localeCompare(b.title));
}

type ScanTask = { project: FeedProject | null; query: string };

/** A scheduled run has to finish inside the caller's patience, so the scan can be
   told how many companies to look at and how long it may keep starting searches. */
export type ScanOptions = { batchSize?: number; timeoutMs?: number; budgetMs?: number };

function taskFor(project: FeedProject | null): ScanTask {
  if (!project) return { project: null, query: '"Canton Network" latest news announcements partnerships launches' };
  const website = cleanHost(project.website);
  return {
    project,
    query: `"${project.name}" ${website ? `(${website} OR "Canton Network")` : '"Canton Network"'} latest news announcements`,
  };
}

export async function scanCantonFeed(projects: FeedProject[], cursor: number, options: ScanOptions = {}) {
  const selected = selectFeedProjects(projects, cursor, options.batchSize ?? FEED_BATCH_SIZE);
  const tasks = [taskFor(null), ...selected.map((project) => taskFor(project))];
  const found: FeedItem[] = [];
  const started = Date.now();
  const budgetMs = options.budgetMs ?? Number.POSITIVE_INFINITY;
  const timeoutMs = options.timeoutMs ?? 15_000;
  const left = () => budgetMs - (Date.now() - started);
  let failed = 0;
  let next = 0;
  let launched = 0;

  // Six slots match the server runtime's outbound connection budget.
  const worker = async () => {
    while (next < tasks.length) {
      if (left() < 300) break;
      const index = next++;
      launched += 1;
      const task = tasks[index]!;
      try {
        const sources = await searchYou(task.query, {
          count: task.project ? 5 : 10,
          freshness: "month",
          maxPerSite: 2,
          signal: AbortSignal.timeout(Math.max(200, Math.min(timeoutMs, left()))),
        });
        for (const source of sources) {
          const projectIds = matchingFeedProjects(source, projects);
          const canton = isCantonNetworkStory(source);
          if (task.project && !projectIds.includes(task.project.id)) continue;
          if (!task.project && !canton && !projectIds.length) continue;
          if (!canton && !projectIds.length) continue;
          found.push({ ...source, projectIds });
        }
      } catch (error) {
        failed += 1;
        console.error(`Canton feed search failed for ${task.project?.name || "Canton Network"}: ${error instanceof Error ? error.message : error}`);
      }
    }
  };

  await Promise.all(Array.from({ length: Math.min(6, tasks.length) }, () => worker()));
  // The first task is the network-wide query, so the rest is what the cursor may move past.
  const scanned = Math.max(0, Math.min(selected.length, launched - 1));
  return {
    items: mergeFeedItems(found).slice(0, 100),
    meta: {
      generatedAt: new Date().toISOString(),
      nextCursor: projects.length ? (cursor + scanned) % projects.length : 0,
      scannedProjects: selected.slice(0, scanned).map((project) => project.id),
      totalProjects: projects.length,
      failed,
    },
  };
}

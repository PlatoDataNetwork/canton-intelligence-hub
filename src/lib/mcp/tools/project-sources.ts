import { resolveProject } from "../../analyst/search";
import { defineTool, ToolError } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { projectSources } from "../../public-api/data";

export default defineTool({
  name: "get_project_sources",
  title: "Project evidence sources",
  description: "Evidence sources (website, socials, GitHub) for one project, each with an evidence status. Mirrors GET /v2/projects/{id}/sources.",
  inputSchema: { project_id: z.string().min(1).max(120).describe("Registry id, e.g. 'digital-asset'.") },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: ({ project_id }) => {
    const resolved = resolveProject(project_id);
    const p = resolved?.doc;
    if (!p) throw new ToolError(`No project with id "${project_id}". Use list_projects to find ids.`);
    return { content: [{ type: "text", text: JSON.stringify(resolved?.matched.kind === "fuzzy" ? { data: projectSources(p), matched: resolved.matched } : projectSources(p), null, 2) }] };
  },
});

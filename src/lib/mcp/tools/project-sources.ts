import { defineTool, ToolError } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { findProject, projectSources } from "../../public-api/data";

export default defineTool({
  name: "get_project_sources",
  title: "Project evidence sources",
  description: "Evidence sources (website, socials, GitHub) for one project, each with an evidence status. Mirrors GET /v1/projects/{id}/sources.",
  inputSchema: { project_id: z.string().min(1).max(120).describe("Registry id, e.g. 'digital-asset'.") },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: ({ project_id }) => {
    const p = findProject(project_id);
    if (!p) throw new ToolError(`No project with id "${project_id}". Use list_projects to find ids.`);
    return { content: [{ type: "text", text: JSON.stringify(projectSources(p), null, 2) }] };
  },
});

import { defineTool, ToolError } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { findProject, projectRepos } from "../../public-api/data";

export default defineTool({
  name: "get_project_repos",
  title: "Project GitHub repositories",
  description: "Public GitHub accounts and top repositories for one project. Mirrors GET /v1/projects/{id}/repos.",
  inputSchema: { project_id: z.string().min(1).max(120).describe("Registry id, e.g. 'digital-asset'.") },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: ({ project_id }) => {
    const p = findProject(project_id);
    if (!p) throw new ToolError(`No project with id "${project_id}".`);
    return { content: [{ type: "text", text: JSON.stringify(projectRepos(p), null, 2) }] };
  },
});

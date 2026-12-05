import { resolveProject } from "../../analyst/search";
import { defineTool, ToolError } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { projectActivity } from "../../public-api/data";

export default defineTool({
  name: "get_project_activity",
  title: "Project development activity",
  description: "Visible GitHub activity for one project over a period. An indicator only, not proof of deployment. Mirrors GET /v2/projects/{id}/activity.",
  inputSchema: {
    project_id: z.string().min(1).max(120),
    period: z.enum(["7d", "30d", "90d", "365d"]).default("30d"),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: ({ project_id, period }) => {
    const resolved = resolveProject(project_id);
    const p = resolved?.doc;
    if (!p) throw new ToolError(`No project with id "${project_id}".`);
    return { content: [{ type: "text", text: JSON.stringify(resolved?.matched.kind === "fuzzy" ? { data: projectActivity(p, period), matched: resolved.matched } : projectActivity(p, period), null, 2) }] };
  },
});

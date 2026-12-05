import { defineTool, ToolError } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { resolveProject } from "../../analyst/search";

export default defineTool({
  name: "get_project",
  title: "Get project profile",
  description: "Full profile for one registry company: description, categories, scraped homepage content, GitHub organisations and top repositories, social links.",
  inputSchema: { project: z.string().min(1).max(120).describe("Project id or name, e.g. 'digital-asset' or 'Euroclear'.") },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: ({ project }) => {
    const resolved = resolveProject(project);
    const d = resolved?.doc;
    if (!d) throw new ToolError(`No registry project matches "${project}".`);
    return { content: [{ type: "text", text: JSON.stringify({ ...d, ...(resolved?.matched.kind === "fuzzy" ? { matched: resolved.matched } : {}) }, null, 2) }] };
  },
});

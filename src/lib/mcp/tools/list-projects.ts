import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { listProjects } from "../../analyst/search";

export default defineTool({
  name: "list_projects",
  title: "List registry projects",
  description: "List Canton registry companies (id, name, categories), optionally filtered by category text.",
  inputSchema: { category: z.string().max(80).optional().describe("Category filter, e.g. 'wallet' or 'NaaS'.") },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: ({ category }) => {
    const rows = listProjects(category);
    return { content: [{ type: "text", text: rows.map((r) => `${r.id}\t${r.name}`).join("\n") || "None." }] };
  },
});

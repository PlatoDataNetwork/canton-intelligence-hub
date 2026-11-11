import { defineTool } from "@lovable.dev/mcp-js";
import { ecosystemStats } from "../../analyst/search";

export default defineTool({
  name: "ecosystem_stats",
  title: "Ecosystem statistics",
  description: "Headline counts for the Canton ecosystem snapshot: projects, GitHub coverage, Canton pages, news and category breakdown.",
  inputSchema: {},
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: () => ({ content: [{ type: "text", text: JSON.stringify(ecosystemStats(), null, 2) }] }),
});

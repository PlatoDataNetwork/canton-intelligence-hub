import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { searchKnowledge } from "../../analyst/search";

export default defineTool({
  name: "search_ecosystem",
  title: "Search the Canton ecosystem",
  description: "Keyword search over registry companies, their scraped homepages and GitHub summaries, canton.network pages, the Infiniti Deep Dive white paper and news.",
  inputSchema: {
    query: z.string().min(1).max(200).describe("Search words, e.g. 'tokenized treasuries custody'."),
    kind: z.enum(["project", "canton", "whitepaper", "news"]).optional().describe("Restrict to one source type."),
    limit: z.number().int().min(1).max(20).optional().describe("Max results (default 8)."),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: ({ query, kind, limit }) => {
    const docs = searchKnowledge(query, { kind, limit });
    const results = docs.map((d) => ({ kind: d.k, id: d.id, title: d.title, url: d.url }));
    return {
      content: [{ type: "text", text: docs.map((d) => `[${d.k}] ${d.title} (${d.id}) ${d.url}`).join("\n") || "No matches." }],
      structuredContent: { results },
    };
  },
});

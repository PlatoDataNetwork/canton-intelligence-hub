import { defineTool, ToolError } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { publicDb } from "../../server/public-db";

export default defineTool({
  name: "list_changes",
  title: "Recent ecosystem changes",
  description: "Signals ingested after a given time (default: last 24h). Mirrors GET /v2/changes.",
  inputSchema: {
    since: z.string().datetime().optional().describe("ISO-8601 time."),
    limit: z.number().int().min(1).max(100).default(30),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async ({ since, limit }) => {
    const s = since ?? new Date(Date.now() - 86400000).toISOString();
    const { data, error } = await publicDb()
      .from("feed_items")
          .select("id,title,source_type,url,host,project_ids,published_at,fetched_at")
      .gt("fetched_at", s)
      .order("fetched_at", { ascending: true })
      .limit(limit);
    if (error) throw new ToolError("Change feed is unavailable right now.");
    return { content: [{ type: "text", text: JSON.stringify(data ?? [], null, 2) }] };
  },
});

import { defineTool } from "@lovable.dev/mcp-js";
import { datasetMetadata } from "../../public-api/data";

export default defineTool({
  name: "dataset_metadata",
  title: "Dataset metadata",
  description: "Snapshot time, record counts, categories, license and evidence statuses. Mirrors GET /v2/datasets/metadata.",
  inputSchema: {},
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: async () => {
    const { refreshDirectory } = await import("../../public-api/live-snapshot.server");
    await refreshDirectory();
    return { content: [{ type: "text", text: JSON.stringify(datasetMetadata(), null, 2) }] };
  },
});

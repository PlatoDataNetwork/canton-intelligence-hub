import { defineTool } from "@lovable.dev/mcp-js";
import { datasetMetadata } from "../../public-api/data";

export default defineTool({
  name: "dataset_metadata",
  title: "Dataset metadata",
  description: "Snapshot time, record counts, categories, license and evidence statuses. Mirrors GET /v1/datasets/metadata.",
  inputSchema: {},
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: () => ({ content: [{ type: "text", text: JSON.stringify(datasetMetadata(), null, 2) }] }),
});

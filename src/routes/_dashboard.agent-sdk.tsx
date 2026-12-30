import { createFileRoute } from "@tanstack/react-router";
import { AgentSdkPage } from "@/apps/agent-sdk/AgentSdkPage";
import { pageHead } from "@/apps/ui";

export const Route = createFileRoute("/_dashboard/agent-sdk")({
  head: () => pageHead("Agent SDK for the Canton Signals API — Canton Signals", "TypeScript and Python clients, MCP setup and AI tool schemas for the Canton Signals V2 API, generated from its OpenAPI description."),
  component: AgentSdkPage,
});

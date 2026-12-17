import { describe, expect, it } from "vitest";

import { responsesBaseURL } from "@/research/responses";

describe("responsesBaseURL", () => {
  it("adds /v1 for the Lovable gateway", () => {
    expect(responsesBaseURL("https://ai.gateway.lovable.dev/v1")).toBe("https://ai.gateway.lovable.dev/v1");
    expect(responsesBaseURL("https://ai.gateway.lovable.dev/")).toBe("https://ai.gateway.lovable.dev/v1");
  });

  it("leaves the project's AI proxy alone, which already maps to the gateway's /v1", () => {
    expect(responsesBaseURL("https://canton-signals.lovable.app/api/public/ai-proxy")).toBe(
      "https://canton-signals.lovable.app/api/public/ai-proxy",
    );
    expect(responsesBaseURL("https://canton-signals.lovable.app/api/public/ai-proxy/")).toBe(
      "https://canton-signals.lovable.app/api/public/ai-proxy",
    );
  });
});

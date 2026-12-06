import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { AiPlatformIcon, AiPlatformName, aiPlatformIcon, aiPlatformName } from "./AiPlatformIcon";

describe("Analytics AI platform identities", () => {
  it("uses the requested Google AI label and the five familiar platform names", () => {
    expect(aiPlatformName("google_ai_overview")).toBe("Google AI");
    expect(aiPlatformName("gpt")).toBe("ChatGPT");
    expect(aiPlatformName("anthropic")).toBe("Claude");
    expect(aiPlatformName("gemini")).toBe("Gemini");
    expect(aiPlatformName("perplexity")).toBe("Perplexity");
  });

  it.each(["gpt", "google_ai_overview", "anthropic", "gemini", "perplexity"])("renders a distinct brand path for %s", (engine) => {
    const icon = aiPlatformIcon(engine);
    expect(icon?.path.length).toBeGreaterThan(20);
    const html = renderToStaticMarkup(<AiPlatformIcon engine={engine} />);
    expect(html).toContain('fill="currentColor"');
    expect(html).toContain("<path");
  });

  it("keeps an accessible text label beside decorative icons", () => {
    const html = renderToStaticMarkup(<AiPlatformName engine="gpt" />);
    expect(html).toContain("ChatGPT");
    expect(html).toContain('aria-hidden="true"');
  });
});

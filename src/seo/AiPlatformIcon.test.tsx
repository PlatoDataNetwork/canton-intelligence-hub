import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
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

  it.each([
    ["gpt", "chatgpt", "#000000"],
    ["perplexity", "perplexity", "#1fb8cd"],
    ["gemini", "gemini", "#8e75b2"],
    ["anthropic", "claude", "#d97757"],
    ["google_ai_overview", "google", "#4285f4"],
  ])("uses the original %s brand color", (engine, id, hex) => {
    const html = renderToStaticMarkup(<AiPlatformIcon engine={engine} />);
    expect(html).toContain(`ai-platform-${id}`);
    expect(readFileSync(resolve(process.cwd(), "src/seo/seo.css"), "utf8")).toContain(`--ai-${id}:${hex}`);
  });

  it("keeps an accessible text label beside decorative icons", () => {
    const html = renderToStaticMarkup(<AiPlatformName engine="gpt" />);
    expect(html).toContain("ChatGPT");
    expect(html).toContain('aria-hidden="true"');
  });
});

import { describe, expect, it } from "vitest";

import { normaliseArticle } from "@/research/article.server";

describe("Canton Signal Feed full-article retrieval", () => {
  it("preserves the complete article body and canonical source attribution", () => {
    const markdown = "# Story\n\nFirst paragraph.\n\nSecond paragraph with [source](https://example.com/evidence).";
    const article = normaliseArticle({
      data: {
        markdown,
        metadata: {
          title: "Story",
          sourceURL: "https://publisher.example/story?ref=feed",
          author: "Original Author",
          publishedTime: "2026-11-10",
        },
      },
    }, "https://publisher.example/story");

    expect(article.markdown).toBe(markdown);
    expect(article.sourceUrl).toBe("https://publisher.example/story?ref=feed");
    expect(article.author).toBe("Original Author");
    expect(article.truncated).toBe(false);
  });

  it("uses the requested article URL when the provider omits its canonical URL", () => {
    const article = normaliseArticle({ markdown: "Full article text", metadata: {} }, "https://publisher.example/original");
    expect(article.sourceUrl).toBe("https://publisher.example/original");
  });
});

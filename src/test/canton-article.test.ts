import { afterEach, describe, expect, it, vi } from "vitest";

import { normaliseArticle, scrapeArticle } from "@/research/article.server";

describe("Canton Signal Feed full-article retrieval", () => {
  it("preserves the complete article body and canonical source attribution", () => {
    const markdown = "# Story\n\nFirst paragraph about the network's validator set and how rewards are distributed across the epoch.\n\nSecond paragraph with [source](https://example.com/evidence) that explains the governance vote behind the fee change.\n\nThird paragraph covering what the update means for firms running nodes in production today.";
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
    const article = normaliseArticle({ markdown: "Full article text. ".repeat(30), metadata: {} }, "https://publisher.example/original");
    expect(article.sourceUrl).toBe("https://publisher.example/original");
  });
});

describe("reading a publisher's page", () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

  it.each(["https://publisher.example/a", "https://cantonnews.org/a"])("keeps the publisher's own status apart from ours (%s)", async (url) => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("no", { status: 403 })));
    await expect(scrapeArticle(url)).rejects.toMatchObject({ status: 502, publisherStatus: 403, message: "The publisher returned 403." });
    vi.stubGlobal("fetch", vi.fn(async () => new Response("<main>Short.</main>")));
    await expect(scrapeArticle(url)).rejects.toMatchObject({ status: 422, publisherStatus: undefined });
  });

  it("uses the caller's time limit, and its own ten seconds without one", async () => {
    const read = vi.fn(async (_url: string, _init: RequestInit) => new Response(`<main>${"Full article text. ".repeat(30)}</main>`));
    vi.stubGlobal("fetch", read);
    const timeout = vi.spyOn(AbortSignal, "timeout"), limit = new AbortController().signal;
    await scrapeArticle("https://publisher.example/a", limit);
    expect(read.mock.calls[0]![1].signal).toBe(limit);
    expect(timeout).not.toHaveBeenCalled();
    await scrapeArticle("https://publisher.example/a");
    expect(timeout).toHaveBeenCalledWith(10_000);
  });
});

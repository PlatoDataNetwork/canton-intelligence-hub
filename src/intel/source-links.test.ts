import { describe, expect, it } from "vitest";
import { extractArticle, limitBodyLinks, sourcePublicationDate } from "./source-links";

const SRC = "https://www.coindesk.com/policy/story";
const html = `<article><p>Body text here.</p>
<a href="/about">About CoinDesk</a><a href="https://markets.coindesk.com/x">Markets</a>
<a href="https://www.sec.gov/rules/proposal.pdf">SEC proposal</a>
<a href="https://twitter.com/foo">tweet</a><a href="https://www.warren.senate.gov/letter">Senators' letter</a>
<a href="https://example.org/third">Third link</a></article>`;

describe("source links", () => {
  it("collects only outbound links from the original article, never the publisher's", () => {
    const { links, text } = extractArticle(html, SRC);
    expect(links.map((l) => l.url)).toEqual(["https://www.sec.gov/rules/proposal.pdf", "https://www.warren.senate.gov/letter", "https://example.org/third"]);
    expect(text).toContain("Body text here.");
  });
  it("keeps at most two cited links and strips publisher or invented links", () => {
    const { links } = extractArticle(html, SRC);
    const body = "A [proposal](https://www.sec.gov/rules/proposal.pdf), a [letter](https://www.warren.senate.gov/letter), [third](https://example.org/third), [desk](https://www.coindesk.com/a) and [made up](https://fake.io/x).";
    expect(limitBodyLinks(body, links, SRC)).toBe("A [proposal](https://www.sec.gov/rules/proposal.pdf), a [letter](https://www.warren.senate.gov/letter), third, desk and made up.");
  });
  it("reads the original date without shifting its calendar day in Eastern time", () => {
    const article = `<script type="application/ld+json">{"@type":"BlogPosting","datePublished":"2024-04-04","dateModified":"2026-06-24T07:16:58.654Z"}</script>${html}`;
    expect(extractArticle(article, SRC).published_at).toBe("2024-04-04T12:00:00.000Z");
  });
  it("recovers datePublished when the surrounding JSON-LD is malformed", () => {
    expect(sourcePublicationDate(`<script type="application/ld+json">{"@type":"BlogPosting","datePublished":"2026-10-30",broken}</script>`)).toBe("2026-10-30T12:00:00.000Z");
  });
  it("reads the main article instead of a short related-story card", () => {
    const page = `<main><h1>Original report</h1><div class="prose"><p>${Array.from({ length: 80 }, () => "Original reporting fact.").join(" ")}</p></div><article class="related-card"><p>Unrelated recommendation.</p></article></main>`;
    const { text } = extractArticle(page, SRC);
    expect(text).toContain("Original report");
    expect(text).toContain("Original reporting fact.");
    expect(text).not.toContain("Unrelated recommendation.");
    expect(text.split(/\s+/).length).toBeGreaterThan(200);
  });
});

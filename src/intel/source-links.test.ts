import { describe, expect, it } from "vitest";
import { extractArticle, limitBodyLinks } from "./source-links";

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
});

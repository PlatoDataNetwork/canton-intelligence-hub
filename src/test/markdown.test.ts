import { describe, expect, it } from "vitest";
import { parse, toHtml } from "@/lib/markdown";

const src = [{ url: "https://a.example/x", title: "A" }, { url: "https://b.example", title: "B" }];

describe("AI answer markdown", () => {
  it("headings and paragraphs", () => {
    const h = toHtml("# Title\n\nFirst para\nline two.\n\n## Sub\n\nEnd *it* **now**.");
    expect(h).toContain("<h3>Title</h3>");
    expect(h).toContain("<h4>Sub</h4>");
    expect(toHtml("## A\n\n### B")).toBe("<h3>A</h3><h4>B</h4>");
    expect(h).toContain("<p>First para<br>line two.</p>");
    expect(h).toContain("<em>it</em> <strong>now</strong>");
  });
  it("nested lists", () => {
    const h = toHtml("- one\n  - one.a\n  - one.b\n- two\n\n3. c\n4. d");
    expect(h).toBe('<ul><li>one<ul><li>one.a</li><li>one.b</li></ul></li><li>two</li></ul><ol start="3"><li>c</li><li>d</li></ol>');
  });
  it("tables with headers and alignment", () => {
    const h = toHtml("| Name | Value |\n|:--|--:|\n| CC | 50% |\n| X | 5 |");
    expect(h).toContain('<th scope="col" style="text-align:left">Name</th>');
    expect(h).toContain('<td style="text-align:right">50%</td>');
    expect((h.match(/<tr>/g) ?? []).length).toBe(3);
    expect(h).toContain('role="region"');
  });
  it("links and citations", () => {
    const h = toHtml("See [docs](https://canton.network) and [1][2] and [9].", { sources: src });
    expect(h).toContain('<a href="https://canton.network" target="_blank" rel="nofollow noopener noreferrer">docs</a>');
    expect(h).toContain('href="https://a.example/x"');
    expect(h).toContain('aria-label="Source 2: B"');
    expect(h).toContain("[9]");
  });
  it("code blocks keep content literal", () => {
    const h = toHtml("```ts\nconst a = <b>1</b>;\n```\nand `x<y`");
    expect(h).toContain('<pre class="md-pre" data-lang="ts"><code>const a = &lt;b&gt;1&lt;/b&gt;;</code></pre>');
    expect(h).toContain("<code>x&lt;y</code>");
  });
  it("partial streaming input never throws", () => {
    const full = "## Head\n\n| a | b |\n|---|---|\n| 1 | **2 |\n\n```js\nlet x\n\n- [link](https://x.y";
    for (let i = 0; i <= full.length; i++) expect(() => toHtml(full.slice(0, i), { sources: src })).not.toThrow();
    expect(parse("```js\nlet x")[0]).toMatchObject({ t: "code", open: true, v: "let x" });
  });
  it("malicious payloads are inert", () => {
    const h = toHtml('<script>alert(1)</script>\n\n<img src=x onerror=alert(1)>\n\n[x](javascript:alert(1)) [y](data:text/html,hi) [z](https://ok.example" onmouseover="a)', { sources: [{ url: "javascript:alert(1)", title: "bad" }] });
    expect(h).not.toContain("<script");
    expect(h).not.toContain("<img");
    expect(h).not.toContain('href="javascript');
    expect(h).toContain("&lt;script&gt;");
    expect(toHtml("[1]", { sources: [{ url: "javascript:alert(1)" }] })).toBe("<p>[1]</p>");
  });
  it("empty answer renders nothing", () => {
    expect(toHtml("")).toBe("");
    expect(toHtml("   \n\n")).toBe("");
  });
});

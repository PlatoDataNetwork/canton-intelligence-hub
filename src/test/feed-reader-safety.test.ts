import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/components/signals-v2/SignalsV2", () => ({ SignalV2Detail: () => null }));
vi.mock("@/lib/signals-v2.functions", () => ({ getSignalV2: vi.fn() }));
import { jsonLd } from "@/lib/json-ld";
import { Route } from "@/routes/_dashboard.signals-v2.$slug";

const escape = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] ?? c);
const slice = (file: string, from: string, to: string) => {
  const s = readFileSync(file, "utf8"), a = s.indexOf(from), b = s.indexOf(to, a);
  if (a < 0 || b < 0) throw new Error(`${file}: ${from} missing`);
  return s.slice(a, b);
};
type Images = { html: (markup: string) => string };
const host: { CantonImages?: Images } = {};
new Function("window", "MutationObserver", readFileSync("public/canton/images.js", "utf8"))(host, class { observe() {} });
const feed = "public/canton/feed.js";
const reader = new Function("window", "C", slice(feed, "  const esc = value", "  /* Inline SVG") + slice(feed, "  // Turn bare web addresses", "  function renderArticle(") + ";return { renderMarkdown, linkifyUrls };")(host, { esc: escape }) as {
  renderMarkdown: (markdown: string, title?: string) => string;
  linkifyUrls: (html: string) => string;
};
const tipHtml = new Function("esc", slice("public/canton/app.js", "function tipHtml(value) {", "document.addEventListener('mousemove'") + ";return tipHtml;")(escape) as (value: string) => string;

const parse = (html: string) => { const t = document.createElement("template"); t.innerHTML = html; return t.content; };
/** No script, no event handler, no attribute outside the reader's own list, no address with another scheme. */
function expectSafe(root: DocumentFragment) {
  const allowed = new Set(["href", "target", "rel", "src", "alt", "loading", "decoding", "referrerpolicy", "srcset", "sizes", "width", "height", "data-image-original"]);
  expect(root.querySelector("script,iframe,object,embed,svg,style")).toBeNull();
  for (const el of root.querySelectorAll("*")) {
    for (const { name, value } of el.attributes) {
      expect(allowed.has(name), `${el.localName} ${name}`).toBe(true);
      if (["href", "src", "data-image-original"].includes(name)) expect(value).toMatch(/^(?:https?:\/\/|mailto:|\/(?!\/)|#|\?|\.\/)/i);
    }
  }
}
const article = (markdown: string) => { const root = parse(reader.renderMarkdown(markdown)); expectSafe(root); return root; };

describe("Signals article reader: hostile text", () => {
  it("keeps a link inside an image description as plain description text", () => {
    const root = article("![a [link](https://example.com/onerror=alert(1)) b](https://example.com/i.png)");
    expect(root.querySelectorAll("img")).toHaveLength(1);
    expect(root.querySelector("a")).toBeNull();
    const nested = article("![see [x](https://example.com/a) here](https://example.com/i.png)");
    expect(nested.querySelector("img")?.getAttribute("alt")).toBe("see [x](https://example.com/a) here");
    expect(nested.querySelector("img")?.getAttribute("src")).toBe("https://example.com/i.png");
    article("![a[b](https://example.com/i.png) c](https://example.com/ onerror=alert(1) x=)");
    article("![[x](https://example.com/onerror=alert(1)//)](https://example.com/i.png)");
    article("[a ![b[c](https://example.com/i.png) onmouseover=alert(1) d](https://example.com/z)");
  });
  it("keeps an image inside link text", () => {
    const img = article("[![Chart](https://example.com/i.png)](https://example.com/page)").querySelector("a > img");
    expect(img?.getAttribute("alt")).toBe("Chart");
    expect(img?.parentElement?.getAttribute("href")).toBe("https://example.com/page");
  });
  it("escapes quotes, backticks and markup in descriptions and addresses", () => {
    const alt = `x" onerror="alert(1)" 'y' \`z\` <script>alert(1)</script>`;
    const root = article(`![${alt}](https://example.com/i.png)`);
    expect(root.querySelector("img")?.getAttribute("alt")).toBe(alt);
    const src = `https://example.com/a"b'c\`d<e>f?x=1&y=2`;
    expect(article(`![i](${src})`).querySelector("img")?.getAttribute("data-image-original")).toBe(src);
    expect(article(`[i](${src})`).querySelector("a")?.getAttribute("href")).toBe(src);
    expect(reader.renderMarkdown("![a`b](https://example.com/i`j.png)")).not.toContain("`");
  });
  it("does not expand replacement patterns or attribute-like text in the image helper", () => {
    for (const pattern of ["$`", "$&", "$'", "$1"]) {
      const root = article(`![A onerror=alert(1) src=](https://example.com/${pattern}.png)`);
      expect(root.querySelector("img")?.getAttribute("data-image-original")).toBe(`https://example.com/${pattern}.png`);
      expect(root.querySelector("img")?.getAttribute("alt")).toBe("A onerror=alert(1) src=");
    }
    const other = parse(host.CantonImages?.html('<img alt="a > src= onerror=alert(1) b" src="https://example.com/i.png">') ?? "");
    expectSafe(other);
    expect(other.querySelector("img")?.getAttribute("alt")).toBe("a > src= onerror=alert(1) b");
  });
  it("shows addresses with any other scheme as plain text", () => {
    for (const url of ["javascript:alert(1)", "JaVaScRiPt:alert(1)", "data:text/html,<b>x</b>", "DATA:image/svg+xml,x", "vbscript:x", "&#106;avascript:alert(1)", "javascript&#58;alert(1)", "%6aavascript:alert(1)", "java\u0000script:alert(1)", "\u0001javascript:alert(1)", "//example.com/x", "/\\example.com", "https://[bad", "file:///etc/x"]) {
      for (const mark of ["", "!"]) {
        const root = article(`${mark}[label](${url})`);
        expect(root.querySelector("a,img"), mark + url).toBeNull();
        expect(root.textContent).toContain(`${mark}[label](`);
      }
    }
    for (const url of ["/signals", "mailto:press@example.com"]) expect(article(`![x](${url})`).querySelector("img")).toBeNull();
  });
  it("handles nested and unclosed brackets, and text that imitates its placeholders", () => {
    for (const text of ["[[1]](https://example.com/a)", "[a [b](https://example.com/a) c](https://example.com/b)", "![[[", "[](https://example.com)", "[x](https://example.com/a", "\uE0000\uE001 [x](https://example.com/a)", "[".repeat(5000) + "](x)"]) article(text);
  });
  it("links bare addresses without taking in a closing quote", () => {
    const a = parse(reader.linkifyUrls(escape('"https://example.com/a" and `https://example.com/b`'))).querySelectorAll("a");
    expect([...a].map((x) => x.getAttribute("href"))).toEqual(["https://example.com/a", "https://example.com/b"]);
  });
});

describe("Signals article reader: normal text", () => {
  it("renders headings, emphasis, lists, code and quotes as before", () => {
    expect(reader.renderMarkdown("# Top\n\nA **bold** *it* __b2__ `code` line\n\n- one\n- two\n\n1. first\n\n> quoted\n\n---\n\n```\n<x> \"y\"\n```\n\n| a | b |")).toBe(
      "<h2>Top</h2><p>A <strong>bold</strong> <em>it</em> <strong>b2</strong> <code>code</code> line</p><ul><li>one</li><li>two</li></ul><ol><li>first</li></ol><blockquote>quoted</blockquote><hr><pre><code>&lt;x&gt; &quot;y&quot;</code></pre><p>| a | b |</p>");
  });
  it("renders links with their emphasis, titles and bare addresses as before", () => {
    const rel = 'target="_blank" rel="nofollow noopener noreferrer"';
    expect(reader.renderMarkdown('See **[the report](https://example.com/r?a=1&b=2 "Title")** and [an *x*](https://example.com/y), https://example.com/x.')).toBe(
      `<p>See <strong><a href="https://example.com/r?a=1&amp;b=2" ${rel}>the report</a></strong> and <a href="https://example.com/y" ${rel}>an <em>x</em></a>, <a href="https://example.com/x" ${rel}>https://example.com/x</a>.</p>`);
  });
  it("links mail addresses and this site's own pages", () => {
    const [mail, page] = article("[Press](mailto:press@example.com) and [Signals](/signals)").querySelectorAll("a");
    expect(mail?.getAttribute("href")).toBe("mailto:press@example.com");
    expect(page?.getAttribute("href")).toBe("/signals");
    expect(page?.hasAttribute("target")).toBe(false);
  });
});

describe("tooltips and structured data", () => {
  it("keeps tooltip formatting and drops any other markup", () => {
    const text = `<b>${"<img src=x onerror=alert(1)>Name"}</b><br><span onclick="x()">5 &lt;b&gt; &amp; more</span><script>alert(1)</script>`;
    const root = parse(tipHtml(text));
    expect(root.querySelector("img,script")).toBeNull();
    expect([...root.querySelectorAll("*")].flatMap((e) => [...e.attributes])).toHaveLength(0);
    expect(tipHtml("<b>Acme</b><br><span>12 commits</span>")).toBe("<b>Acme</b><br><span>12 commits</span>");
  });
  it("cannot be closed by </script> in an article title", () => {
    const hostile = "x</script><script>alert(1)</script><!--";
    expect(jsonLd({ a: hostile })).not.toContain("<");
    const head = (Route.options.head as unknown as (a: unknown) => { scripts: { children: string }[] })({
      params: { slug: "x" }, loaderData: { article: { title: hostile, summary: hostile, published_at: "2026-12-30", sources: [{ url: "https://example.com/</script>" }] } },
    });
    const children = head.scripts[0]?.children ?? "";
    expect(children).not.toContain("<");
    expect((JSON.parse(children) as { headline: string }).headline).toBe(hostile);
  });
});

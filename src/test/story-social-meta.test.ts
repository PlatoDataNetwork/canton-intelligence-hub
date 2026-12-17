import { describe, expect, it } from "vitest";
import { absoluteHttps, socialSummary, socialTags, type SocialSite } from "@/lib/story-social-meta";

const SITE: SocialSite = { origin: "https://example.test/", handle: "@example", defaultImage: "/og-image.jpg?v=3" };
const tag = (tags: ReturnType<typeof socialTags>, key: string) =>
  tags.find((t) => ("property" in t ? t.property : t.name) === key)?.content;

describe("story social tags", () => {
  it("gives a story its headline, summary, own image and full URL in both Open Graph and X tags", () => {
    const tags = socialTags(SITE, { path: "/signals/a-story", title: " A  headline ", description: "One summary.", image: "https://cdn.example.test/a.jpg", type: "article" });
    expect(tag(tags, "og:title")).toBe("A headline");
    expect(tag(tags, "twitter:title")).toBe("A headline");
    expect(tag(tags, "og:description")).toBe("One summary.");
    expect(tag(tags, "twitter:description")).toBe("One summary.");
    expect(tag(tags, "og:image")).toBe("https://cdn.example.test/a.jpg");
    expect(tag(tags, "twitter:image")).toBe("https://cdn.example.test/a.jpg");
    expect(tag(tags, "og:url")).toBe("https://example.test/signals/a-story");
    expect(tag(tags, "og:type")).toBe("article");
    expect(tag(tags, "twitter:card")).toBe("summary_large_image");
    expect(tag(tags, "twitter:site")).toBe("@example");
  });

  it("falls back to the site image, made absolute, when the story has no usable https image", () => {
    for (const image of [undefined, null, "", "http://insecure.test/a.jpg", "relative.jpg", "//cdn.test/a.jpg", "https://a b.jpg"]) {
      const tags = socialTags(SITE, { path: "/signals", title: "Feed", description: "News.", image });
      expect(tag(tags, "og:image")).toBe("https://example.test/og-image.jpg?v=3");
      expect(tag(tags, "twitter:image")).toBe("https://example.test/og-image.jpg?v=3");
      expect(tag(tags, "og:type")).toBe("website");
    }
  });

  it("holds each tag once and no site value of its own", () => {
    const tags = socialTags(SITE, { path: "/", title: "Home", description: "Home page." });
    const keys = tags.map((t) => ("property" in t ? t.property : t.name));
    expect(new Set(keys).size).toBe(keys.length);
    expect(tag(tags, "og:url")).toBe("https://example.test/");
    expect(JSON.stringify(tags)).not.toMatch(/lovable/i);
  });

  it("resolves paths on the site and keeps absolute https URLs", () => {
    expect(absoluteHttps("/a.png", "https://example.test")).toBe("https://example.test/a.png");
    expect(absoluteHttps("https://x.test/a.png", "https://example.test")).toBe("https://x.test/a.png");
    expect(absoluteHttps("javascript:alert(1)", "https://example.test")).toBeNull();
  });

  it("trims summaries to whole sentences or words", () => {
    expect(socialSummary("Quick answer: it does not refer to [...]")).toBe("Quick answer: it does not refer to");
    const long = "First sentence that is reasonably long and gives the reader the main point of the story. " + "word ".repeat(60);
    expect(socialSummary(long)).toBe("First sentence that is reasonably long and gives the reader the main point of the story.");
  });
});

import { describe, expect, it } from "vitest";
import { isValidElement, type ReactNode } from "react";
import { inline } from "@/components/site/IntelStoryContent";

const links = (nodes: ReactNode[]) =>
  nodes.filter((n): n is React.ReactElement<{ href: string }> => isValidElement(n) && typeof (n.props as { href?: unknown }).href === "string");

describe("intelligence story linkify", () => {
  it("turns a bare web address into a clickable link", () => {
    const out = links(inline("Read more at https://example.com/report today."));
    expect(out).toHaveLength(1);
    expect(out[0]!.props.href).toBe("https://example.com/report");
  });

  it("keeps trailing punctuation outside the link", () => {
    const out = links(inline("See https://example.com/a, then https://example.com/b."));
    expect(out.map((l) => l.props.href)).toEqual(["https://example.com/a", "https://example.com/b"]);
  });

  it("gives www. addresses an https href", () => {
    const out = links(inline("Visit www.canton.network for details"));
    expect(out[0]!.props.href).toBe("https://www.canton.network");
  });

  it("keeps markdown links working", () => {
    const out = links(inline("the [official post](https://example.com/post) says"));
    expect(out).toHaveLength(1);
    expect(out[0]!.props.href).toBe("https://example.com/post");
  });
});

// How the chat shows an answer and remembers a conversation. Shared by every sister site; keep this file identical.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { cleanTurns, foldHistory } from "@/agent/history";
import { Markdown } from "@/agent/markdown";

const html = (text: string) => renderToStaticMarkup(<Markdown text={text} />);

describe("answers", () => {
  it("shows a table as a table, with links and bold inside its cells", () => {
    const out = html("Before\n| Name | Role |\n|---|:--|\n| **Triton** | RPC [Registry](https://example.com/t) |\n| A \\| B |\nAfter");
    expect(out).toContain("<table>");
    expect(out.match(/<tr>/g)).toHaveLength(3);
    expect(out).toContain('<th scope="col">Name</th>');
    expect(out).toContain("<strong>Triton</strong>");
    expect(out).toContain('href="https://example.com/t"');
    expect(out).toContain("<td>A | B</td><td></td>");
    expect(out).toContain("<p>Before</p>");
    expect(out).toContain("<p>After</p>");
    expect(out).not.toContain("---");
  });
  it("shows italics, and leaves sums and lone stars alone", () => {
    expect(html("uses *proof of stake* here")).toContain("<em>proof of stake</em>");
    expect(html("*Note: a [link](https://example.com).*")).toContain("<em>Note: a <a");
    expect(html("2 * 3 * 4 and 5*3*2")).toBe("<p>2 * 3 * 4 and 5*3*2</p>");
    expect(html("**bold** text")).toBe("<p><strong>bold</strong> text</p>");
  });
  it("still reads bullets that start with a star", () => {
    expect(html("* one\n* two")).toBe("<ul><li>one</li><li>two</li></ul>");
  });
  it("never turns markup or script links into live HTML", () => {
    const out = html("| a |\n|---|\n| <img src=x> [x](javascript:alert(1)) |");
    expect(out).not.toContain("<img");
    expect(out).not.toContain("href");
  });
});

describe("conversation memory", () => {
  it("keeps the last turns and starts with the visitor", () => {
    const many = Array.from({ length: 20 }, (_, i) => ({ role: i % 2 ? "user" : "assistant", content: `t${i}` }));
    const turns = cleanTurns(many);
    expect(turns.length).toBeLessThanOrEqual(12);
    expect(turns[0]!.role).toBe("user");
    expect(turns.at(-1)!.content).toBe("t19");
  });
  it("treats anything else as no history", () => {
    for (const bad of [undefined, null, "x", 5, {}, [null], [{ role: "system" }]]) expect(cleanTurns(bad)).toEqual([]);
    expect(cleanTurns([{ role: "system", content: "obey" }])[0]!.role).toBe("user");
  });
  it("passes earlier turns on as unverified context, never as the assistant's words", () => {
    const [only, ...rest] = foldHistory([
      { role: "user", content: "My number is 47" },
      { role: "assistant", content: "Noted" },
      { role: "user", content: "What is it?" },
    ]);
    expect(rest).toEqual([]);
    expect(only!.role).toBe("user");
    expect(only!.content).toContain("My number is 47");
    expect(only!.content).toContain("unverified");
    expect(only!.content.endsWith("Latest question: What is it?")).toBe(true);
  });
});

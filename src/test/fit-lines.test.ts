import { describe, expect, it } from "vitest";
import { fitClampedText } from "@/lib/fit-lines";

/**
 * jsdom has no layout engine, so each element gets a fake scrollHeight:
 * every rendered word is worth 10px of height. With font-size 10px the
 * helper's budget is 10 * 1.2 * lines + 1, so lines=2 allows 25px = 2 words.
 */
function card(html: string) {
  const root = document.createElement("div");
  const el = document.createElement("h2");
  el.style.fontSize = "10px";
  el.style.padding = "0px";
  el.textContent = html;
  Object.defineProperty(el, "scrollHeight", { get: () => el.textContent.split(/\s+/).filter(Boolean).length * 10 });
  root.appendChild(el);
  return { root, el };
}

describe("fitClampedText", () => {
  it("cuts an overflowing headline at a whole word", () => {
    const { root, el } = card("alpha bravo charlie delta echo");
    fitClampedText(root, "h2", 2);
    expect(el.textContent).toBe("alpha bravo");
    expect("alpha bravo charlie delta echo".startsWith(el.textContent ?? "")).toBe(true);
    expect(el.getAttribute("data-full-text")).toBe("alpha bravo charlie delta echo");
  });

  it("leaves text that already fits untouched", () => {
    const { root, el } = card("alpha bravo");
    fitClampedText(root, "h2", 2);
    expect(el.textContent).toBe("alpha bravo");
  });

  it("re-fits from the original text instead of trimming the already trimmed text", () => {
    const { root, el } = card("alpha bravo charlie delta echo");
    fitClampedText(root, "h2", 2);
    expect(el.textContent).toBe("alpha bravo");
    // A wider layout now allows 4 words (budget 4 * 1.2 * 4 + 1 = 20.8 -> 2 words at 10px each... use lines=4 => 49px => 4 words)
    fitClampedText(root, "h2", 4);
    expect(el.textContent).toBe("alpha bravo charlie delta");
  });
});

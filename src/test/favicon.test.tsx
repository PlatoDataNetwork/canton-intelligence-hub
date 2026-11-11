import { fireEvent, render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Favicon } from "@/dash/ui";

/**
 * A domain gets its own icon beside it. The guard is the part worth testing: a wire report's link table
 * lists "NASDAQ: MVIS", "please contact us here" and an email address beside the real domains, and each
 * would otherwise become a request that 404s and an image that renders broken.
 */
const img = (d: string | null | undefined) =>
  render(<Favicon domain={d} />).container.querySelector("img");

describe("Favicon", () => {
  it("draws an icon for a hostname, from the domain alone", () => {
    const el = img("finance.yahoo.com")!;
    expect(el).not.toBeNull();
    expect(el.getAttribute("src")).toBe("https://icons.duckduckgo.com/ip3/finance.yahoo.com.ico");
  });

  it("strips www and a scheme, and lowercases", () => {
    for (const d of ["https://www.Microvision.com", "WWW.microvision.com", "microvision.com/sensors"])
      expect(img(d)!.getAttribute("src")).toBe("https://icons.duckduckgo.com/ip3/microvision.com.ico");
  });

  it("draws nothing for the things a link table carries that are not domains", () => {
    for (const bad of [
      "NASDAQ: MVIS",
      "please contact us here",
      "MVIS@darrowir.com",
      "Java",
      "localhost",
      "",
      " ",
      null,
      undefined,
    ])
      expect(img(bad), JSON.stringify(bad)).toBeNull();
  });

  it("keeps an icon at any size the host serves, including 48x48", () => {
    // 1.11.0 hid 48x48 as DuckDuckGo's unknown-domain globe. nasdaq.com, accessnewswire.com,
    // autofutures.tv and therobotreport.com all serve real icons at exactly that size, so the
    // heuristic hid four real icons on MVIS's PR table. Size cannot tell the two apart.
    for (const size of [16, 32, 48, 64, 192]) {
      const el = img("nasdaq.com")!;
      Object.defineProperty(el, "naturalWidth", { value: size, configurable: true });
      Object.defineProperty(el, "naturalHeight", { value: size, configurable: true });
      fireEvent.load(el);
      expect(el.style.display, String(size)).not.toBe("none");
    }
  });

  it("hides an icon that fails outright", () => {
    const el = img("sec.gov")!;
    fireEvent.error(el);
    expect(el.style.display).toBe("none");
  });

  it("is decorative, so a screen reader does not read every publisher twice", () => {
    const el = img("apnews.com")!;
    expect(el.getAttribute("alt")).toBe("");
    expect(el.getAttribute("aria-hidden")).toBe("true");
  });

  it("does not fetch until scrolled to, and never sends the page URL", () => {
    const el = img("tradingview.com")!;
    expect(el.getAttribute("loading")).toBe("lazy");
    expect(el.getAttribute("referrerpolicy")).toBe("no-referrer");
  });
});

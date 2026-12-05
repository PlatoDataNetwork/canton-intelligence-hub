import { describe, it, expect } from "vitest";
import { parseOfficialModals, cctoolsSlugs, buildCctoolsProject, domainOf } from "./registry-parse";

describe("directory check parsers", () => {
  it("reads an official directory entry", () => {
    const html = `<div id="acme" class="ecosystem-modal"><div class="modal-content"><img src="https://cdn/x.png" loading="lazy" alt="" class="ecosystem-logo"/><h3>Acme &amp; Co</h3><div class="link-block"><a href="https://www.acme.io/" target="_blank" class="l"></a></div><div class="ecosystem-description modal-description w-richtext"><p>Builds things.</p></div><a href="#" class="close-modal"></a>`;
    expect(parseOfficialModals(html)).toEqual([{ id: "acme", name: "Acme & Co", logo: "https://cdn/x.png", url: "https://www.acme.io/", domain: "acme.io", description: "Builds things." }]);
  });
  it("ignores a social link as the company domain", () => {
    const html = `<div id="b" class="ecosystem-modal"><h3>B</h3><a href="https://www.linkedin.com/company/b" target="_blank"></a><a class="close-modal"></a>`;
    expect(parseOfficialModals(html)[0]?.domain).toBeUndefined();
  });
  it("lists only CC Tools company pages from the sitemap", () => {
    expect(cctoolsSlugs("<loc>https://cctools.network/academy/x</loc><loc>https://cctools.network/ecosystem/7lock</loc><loc>https://cctools.network/ecosystem/7lock</loc>")).toEqual(["7lock"]);
  });
  it("builds a CC Tools company with roles and utilities", () => {
    const ld = JSON.stringify({ "@type": "Organization", name: "Zed", sameAs: ["https://zed.xyz", "https://x.com/zed"], knowsAbout: ["Wallet", "Validator"], description: "A wallet" });
    const p = buildCctoolsProject("zed", `<script type="application/ld+json">${ld}</script>`, "2026-11-19T00:00:00Z");
    if (!p) throw new Error("Missing CC Tools fixture");
    expect(p.domain).toBe("zed.xyz");
    expect(p.roles).toEqual(["Validator"]);
    expect(p.utilities).toEqual(["Wallets"]);
    expect(p.verification).toBe("independent_only");
  });
  it("normalises domains", () => expect(domainOf("WWW.Foo.com/path")).toBe("foo.com"));
});

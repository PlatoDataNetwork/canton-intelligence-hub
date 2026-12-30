import { describe, expect, it } from "vitest";
import { channels } from "./api";
import { cell } from "./export";
import { mailLink, safeImage, safeLink } from "./links";

describe("links made from stored CRM text", () => {
  it("allows http, https and mailto, and reads a bare domain as https", () => {
    expect(safeLink("https://a.example/x")).toBe("https://a.example/x");
    expect(safeLink("http://a.example")).toBe("http://a.example/");
    expect(safeLink("mailto:a@b.example")).toBe("mailto:a@b.example");
    expect(safeLink("a.example/me")).toBe("https://a.example/me");
    expect(safeLink("a.example:8080/me")).toBe("https://a.example:8080/me");
  });
  it.each(["javascript:alert(1)", " JaVaScRiPt:alert(1)", "java\nscript:alert(1)", "data:text/html,<b>", "vbscript:x", "file:///etc/passwd", "blob:https://a.example/1", "", null])(
    "refuses %j",
    (v) => expect(safeLink(v)).toBeNull(),
  );
  it("keeps extra mail fields and non-web images out", () => {
    expect(mailLink("a+b@c.example")).toBe("mailto:a+b@c.example");
    expect(mailLink("a@c.example?bcc=x@y.example")).toBeNull();
    expect(safeImage("mailto:a@b.example")).toBeNull();
  });
  it("applies to every contact button", () => {
    const c = { profile_url: "javascript:alert(1)", twitter_username: "../x", public_email: "a@b?cc=c@d", blog: "javascript:alert(1)", github_login: "octo" };
    expect(channels(c)).toEqual({ github: "https://github.com/octo", x: "https://x.com/..%2Fx", email: null, site: null });
  });
});

describe("CSV cells", () => {
  it.each(["=1+1", "+1", "-1", "@SUM(A1)", "\tx"])("shows %j as text", (v) => expect(cell(v)).toBe(`'${v}`));
  it("also covers carriage returns, quoted cells and each item of a list", () => {
    expect(cell("\rx")).toBe(`"'\rx"`);
    expect(cell('=HYPERLINK("http://x","y")')).toBe(`"'=HYPERLINK(""http://x"",""y"")"`);
    expect(cell(["ok", "=cmd"])).toBe("ok;'=cmd");
  });
  it("leaves ordinary text and numbers alone", () => {
    expect(cell("a-b")).toBe("a-b");
    expect(cell(-5)).toBe("-5");
    expect(cell(null)).toBe("");
  });
});

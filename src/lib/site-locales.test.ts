import { describe, expect, it } from "vitest";
import { alternatesOf, localizedPath, siteLocales, splitLocale } from "./site-locales";

describe("site locales", () => {
  it("keeps English at the plain path and prefixes other languages", () => {
    expect(localizedPath("/signals")).toBe("/signals");
    expect(localizedPath("/signals", "ar")).toBe("/ar/signals");
    expect(localizedPath("/", "ar")).toBe("/ar");
  });

  it("reads a language prefix only for enabled languages", () => {
    expect(splitLocale("/ar/signals/x", ["ar"])).toEqual({ locale: "ar", path: "/signals/x" });
    expect(splitLocale("/ar", ["ar"])).toEqual({ locale: "ar", path: "/" });
    expect(splitLocale("/ar/signals", [])).toEqual({ locale: "en", path: "/ar/signals" });
  });

  it("has no alternates while only English is enabled", () => {
    expect(alternatesOf("/signals", [])).toEqual([]);
  });

  it("takes languages from SITE_LOCALES, ignoring unknown ones and English", () => {
    const before = process.env["SITE_LOCALES"];
    process.env["SITE_LOCALES"] = "ar, en, xx, es, ar";
    try { expect(siteLocales()).toEqual(["ar", "es"]); } finally { if (before == null) delete process.env["SITE_LOCALES"]; else process.env["SITE_LOCALES"] = before; }
  });
});

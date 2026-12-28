import { expect, it } from "vitest";
import { isRedirect } from "@tanstack/react-router";
import { Route } from "@/routes/admin.analytics";

const before = (tab?: string) => (Route.options.beforeLoad as (ctx: { search: { tab?: string } }) => void)({ search: tab === undefined ? {} : { tab } });
it("permanently redirects the old Analytics Video link to X Data", () => {
  let thrown: unknown;
  try { before("video"); } catch (e) { thrown = e; }
  expect(isRedirect(thrown)).toBe(true);
  const r = thrown as { options: { to: string; search: unknown; statusCode: number } };
  expect(r.options).toMatchObject({ to: "/admin/x-data", search: { tab: "video" }, statusCode: 301 });
});
it("leaves every other Analytics tab in place", () => {
  expect(() => before("geo")).not.toThrow();
  expect(() => before()).not.toThrow();
});

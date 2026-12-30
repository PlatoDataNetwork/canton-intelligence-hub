import { describe, expect, it } from "vitest";
import { safeNext } from "./safe-next";

describe("where sign-in may send someone", () => {
  it.each(["/api-analytics", "/crm", "/crm/", "/crm/tasks", "/crm?stage=new&q=a%2Fb", "/crm/contacts/octo-cat", "/crm/contacts/a%20b", "/crm/campaigns/1#top"])(
    "keeps %s",
    (path) => expect(safeNext(path)).toBe(path),
  );
  it.each([
    "//evil.example", "//evil.example/crm", "/\\evil.example", "/crm\\..\\x", "\\\\evil.example/crm",
    "https://evil.example/crm", "https:/crm", "javascript:alert(1)", "crm", "", "/", "/registry", "/crmx", "/CRM", "/auth?next=/crm",
    "/crm/../registry", "/crm/%2e%2e/registry", "/crm/%2E./registry", "/crm//evil.example", "/crm/%2f%2fevil.example",
    "/crm%2f..%2fregistry", "/%2f/evil.example", "%2Fcrm", "/crm/%5cevil", "/crm/%252e%252e/registry", "/crm/%0d%0aSet-Cookie", "/crm/%",
    " /crm", "/crm\n", "/api-analytics/", "/api-analytics/x", "/api-analytics?range=7d", "/api-analytics#a", "/api-analyticsx", "//api-analytics", "/API-analytics", "/alerts", "/api", "/crm\t/x", null, undefined, 5, ["/crm"], { next: "/crm" },
  ])("refuses %j", (raw) => expect(safeNext(raw)).toBeNull());
});

import { expect, it } from "vitest";
import { leaveAdmin } from "@/lib/admin-redirects";

it("sends the former admin addresses back temporarily, to an address no cached redirect covers", () => {
  expect(leaveAdmin("/analytics", "").options).toMatchObject({ href: "/analytics?from=admin", statusCode: 307 });
  expect(leaveAdmin("/x-data", "?tab=video").options).toMatchObject({ href: "/x-data?tab=video&from=admin", statusCode: 307 });
});

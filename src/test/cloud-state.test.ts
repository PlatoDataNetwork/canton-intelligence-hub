import { describe, expect, it } from "vitest";

import { isMissingTable } from "@/dash/cloud";

// A Cloud project whose migrations never ran answers PGRST205; that is setup, not a failure, so the page
// serves the snapshot without the "could not load" banner (QUCY, Oct 2026).
describe("missing table is a setup state", () => {
  it("recognises PostgREST and Postgres missing-table errors", () => {
    expect(
      isMissingTable({
        code: "PGRST205",
        message: "Could not find the table 'public.dashboard_docs' in the schema cache",
      }),
    ).toBe(true);
    expect(
      isMissingTable({ code: "42P01", message: 'relation "public.dashboard_docs" does not exist' }),
    ).toBe(true);
    expect(isMissingTable({ message: "Could not find the table 'public.dashboard_docs'" })).toBe(
      true,
    );
  });
  it("treats every other error as a real failure", () => {
    expect(isMissingTable({ code: "PGRST301", message: "JWT expired" })).toBe(false);
    expect(
      isMissingTable({ code: "57014", message: "canceling statement due to statement timeout" }),
    ).toBe(false);
    expect(isMissingTable(null)).toBe(false);
  });
});

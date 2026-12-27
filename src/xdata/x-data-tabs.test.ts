import { expect, it } from "vitest";
import { xDataSearchSchema, xDataTabFromSlug } from "./x-data-tabs";

it("opens Video from its shareable address", () => {
  const url = new URL("https://canton.w3ai.io/x-data?tab=video");
  expect(xDataTabFromSlug(xDataSearchSchema.parse(Object.fromEntries(url.searchParams)).tab)).toBe("video");
  expect(xDataTabFromSlug("VIDEO")).toBe("video");
});
it("falls back to Posts for absent or unknown tabs", () => {
  expect(xDataTabFromSlug(xDataSearchSchema.parse({}).tab)).toBe("posts");
  expect(xDataTabFromSlug("posts")).toBe("posts");
  expect(xDataTabFromSlug("unknown")).toBe("posts");
  expect(xDataTabFromSlug("")).toBe("posts");
});

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { Dashboard } from "@/dash/Dashboard";
import { collectionCounts, searchDocuments, snapshotRows } from "@/dash/documents-data";
import { DATASETS } from "./datasets";

afterEach(cleanup);

it("counts every snapshot document once, before engine defaults", () => {
  const data = DATASETS.active.data as unknown as Record<string, unknown>;
  const total = Object.values(data).reduce<number>(
    (sum, docs) => sum + (Array.isArray(docs) ? docs.length : 0),
    0,
  );
  const rows = snapshotRows(DATASETS.active.data);
  expect(rows).toHaveLength(total);
  const counts = collectionCounts(rows);
  expect(counts).toHaveLength(18);
  expect(counts.find(([name]) => name === "actions")?.[1]).toBe(22);
  expect(counts.reduce((sum, [, count]) => sum + count, 0)).toBe(total);
});

it("combines collection filters with case-insensitive nested payload search", () => {
  const rows = [
    { collection: "actions", id: "a1", data: { nested: { owner: "Kyle", status: "Review" } } },
    { collection: "posts", id: "p1", data: { owner: "Kyle" } },
  ];
  expect(searchDocuments(rows, "actions", " KYLE review ").map((r) => r.id)).toEqual(["a1"]);
  expect(searchDocuments(rows, "posts", "review")).toEqual([]);
});

it("filters records, opens the original payload, and paginates", () => {
  const rows = snapshotRows(DATASETS.active.data);
  localStorage.clear();
  location.hash = "#documents";
  Element.prototype.scrollIntoView ??= () => {};
  window.scrollTo = () => {};
  const set = DATASETS.active;
  render(<Dashboard config={set.config} content={set.content} snapshot={set.data} />);
  fireEvent.click(screen.getByRole("button", { name: "actions 22" }));
  expect(screen.getByRole("status").textContent).toBe("1–20 of 22 records");
  fireEvent.click(screen.getByRole("button", { name: "Next page" }));
  expect(screen.getByRole("status").textContent).toBe("21–22 of 22 records");
  const target = rows.find((r) => r.collection === "actions");
  if (!target) throw new Error("Missing actions fixture");
  fireEvent.change(screen.getByRole("searchbox"), { target: { value: target.id } });
  const inspect = screen.getAllByRole("button", { name: "Inspect" })[0];
  if (!inspect) throw new Error("Missing inspect control");
  fireEvent.click(inspect);
  expect(JSON.parse(screen.getByLabelText(`Record ${target.id}`).textContent ?? "{}")).toEqual(
    target,
  );
});

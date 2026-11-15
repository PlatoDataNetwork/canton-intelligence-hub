import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { MobileFilterSheet } from "./MobileFilterSheet";

describe("Controlled registry filter sheet", () => {
  it("changes existing filter state without submitting or creating records", () => {
    function Harness() {
      const [source, setSource] = useState("");
      return <MobileFilterSheet open onOpenChange={() => {}}><select aria-label="Source" value={source} onChange={e => setSource(e.target.value)}><option value="">All</option><option value="official_only">Official</option></select><output aria-label="Selected source">{source}</output></MobileFilterSheet>;
    }
    render(<Harness />);
    fireEvent.change(screen.getByRole("combobox", { name: "Source" }), { target: { value: "official_only" } });
    expect(screen.getByLabelText("Selected source").textContent).toBe("official_only");
  });
});
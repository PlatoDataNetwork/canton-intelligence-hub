import { render, screen, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { SegmentedSelector, ViewToggle } from "./controls";

describe("presentation callbacks", () => {
  it("passes the existing timeframe value without transforming it", () => {
    const change = vi.fn();
    render(<SegmentedSelector label="Period" value="30" onValueChange={change} options={[{value:"30",label:"30D"},{value:"90",label:"90D"}]} />);
    fireEvent.click(screen.getByRole("radio",{name:"90D"}));
    expect(change).toHaveBeenCalledWith("90");
  });
  it("passes list selection to the supplied callback", () => {
    const change = vi.fn();
    render(<ViewToggle value="grid" onValueChange={change} />);
    fireEvent.click(screen.getByRole("radio",{name:"list view"}));
    expect(change).toHaveBeenCalledWith("list");
  });
});

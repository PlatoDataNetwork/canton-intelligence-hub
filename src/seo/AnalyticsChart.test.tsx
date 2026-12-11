import { fireEvent, render, screen, cleanup } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { AnalyticsChart } from "./AnalyticsChart";

afterEach(cleanup);
it("reads exact daily values on hover, preserving zero and missing observations", () => {
  render(<AnalyticsChart rows={[{ date: "2026-12-11", values: { sessions: 1234, users: 0 } }]} metric={{ key: "sessions", label: "Sessions" }} metrics={[{ key: "sessions", label: "Sessions" }, { key: "users", label: "Users" }, { key: "views", label: "Views" }]} />);
  fireEvent.mouseEnter(screen.getByRole("button"));
  const values = [...screen.getByRole("tooltip").querySelectorAll("dd")].map((el) => el.textContent);
  expect(values).toEqual(["1,234", "0", "Unavailable"]);
});
it("shows the selected observation by keyboard focus and tap", () => {
  render(<AnalyticsChart rows={[{ date: "2026-12-10", values: { sessions: 12 } }, { date: "2026-12-11", values: { sessions: 34 } }]} metric={{ key: "sessions", label: "Sessions" }} metrics={[{ key: "sessions", label: "Sessions" }]} />);
  const buttons = screen.getAllByRole("button");
  const first = buttons[0], second = buttons[1];
  if (!first || !second) throw new Error("Missing daily observations");
  fireEvent.focus(first);
  expect(screen.getByRole("tooltip").querySelector("dd")?.textContent).toBe("12");
  fireEvent.click(second);
  expect(screen.getByRole("tooltip").querySelector("dd")?.textContent).toBe("34");
});
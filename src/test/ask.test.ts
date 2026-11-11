import { describe, expect, it } from "vitest";

import snapshot from "@/dashboard.data.json";
import { complete } from "@/dash/context";
import { numberCites, resolveCite } from "@/dash/ask-cites";
import type { Data } from "@/dash/types";
import { biggestMoves, compareReturns, priceWindow, seriesList } from "@/lib/market-chat/market-tools";

// Reads the active company's data; never assumes the example's ids.
const data = complete(snapshot as unknown as Partial<Data>);
const series = seriesList(data);
const s = series[0]!;
const rows = s.rows;

describe("Ask market tools", () => {
  it("computes a window's change from its first and last close", () => {
    const from = rows[Math.max(0, rows.length - 10)]![0];
    const to = rows.at(-1)![0];
    const w = priceWindow(data, s.symbol, from, to) as { changePct: number; firstClose: number; lastClose: number };
    const first = rows.find((r) => r[0] >= from)![4];
    const last = rows.at(-1)![4];
    expect(w.firstClose).toBe(first);
    expect(w.lastClose).toBe(last);
    expect(w.changePct).toBeCloseTo(((last - first) / first) * 100, 1);
  });

  it("orders biggest moves by absolute one-day change and cites each bar", () => {
    const { moves } = biggestMoves(data, s.symbol, null, null, 5) as { moves: { changePct: number; cite: string; date: string }[] };
    expect(moves.length).toBe(5);
    for (let i = 1; i < moves.length; i++)
      expect(Math.abs(moves[i - 1]!.changePct)).toBeGreaterThanOrEqual(Math.abs(moves[i]!.changePct));
    expect(moves[0]!.cite).toBe(`market/${s.id}@${moves[0]!.date}`);
  });

  it("compares every loaded series over the same window", () => {
    expect(compareReturns(data, null, null).series.length).toBe(series.length);
  });

  it("rejects an unknown symbol instead of inventing one", () => {
    expect(priceWindow(data, "NOPE-XYZ", null, null)).toHaveProperty("error");
  });
});

describe("Ask citations", () => {
  it("numbers repeated citations once, in order of first use", () => {
    const bar = `market/${s.id}@${rows.at(-1)![0]}`;
    const out = numberCites(`A [${bar}] B [market/${s.id}] C [${bar}]`);
    expect(out.tokens).toEqual([bar, `market/${s.id}`]);
    expect(out.text).toBe("A \\[1\\] B \\[2\\] C \\[1\\]");
  });

  it("resolves a daily-bar citation to that bar's close", () => {
    const last = rows.at(-1)!;
    const c = resolveCite(data, `market/${s.id}@${last[0]}`);
    expect(c.found).toBe(true);
    expect(c.detail).toContain(last[4].toLocaleString("en-US", { maximumFractionDigits: 2 }));
  });

  it("flags a citation to a record that does not exist", () => {
    expect(resolveCite(data, "intel_events/does-not-exist").found).toBe(false);
    expect(resolveCite(data, `market/${s.id}@1900-01-01`).found).toBe(false);
  });
});

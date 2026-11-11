/**
 * The real COPR, SNES and QUCY snapshots, mapped by fromLegacy, render both views without an error. This
 * is the check the repo migrations rely on: the contract accepts their data (contract-loss.test.ts) and
 * the engine draws it. Empty states are printed for the migration reports, not asserted here.
 */
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { Config } from "@/dash/company";
import { Dashboard } from "@/dash/Dashboard";
import { fromLegacy } from "@/dash/legacy";
import type { Data } from "@/dash/types";

import { DATASETS } from "./datasets";
import { tab } from "./tabs";
import { LEGACY, readLegacy } from "./legacy-snapshots";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe.each(LEGACY.map((l) => [l.name, l] as const))("real snapshot %s renders", (_n, snap) => {
  const raw = readLegacy(snap);
  const ticker = snap.self,
    bench = snap.bench;
  it.skipIf(!raw)("in both views", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-10-16T12:00:00"));
    const base = DATASETS.example.config;
    const config: Config = {
      ...base,
      key: ticker.toLowerCase(),
      company: { ...base.company, ticker },
      market: {
        ...base.market,
        main: ticker.toLowerCase(),
        benchmark: { id: bench, label: bench.toUpperCase(), name: "the benchmark" },
        extras: [],
      },
    };
    const data = fromLegacy(raw!, { self: ticker }) as Data;
    const r = render(
      <Dashboard config={config} content={DATASETS.example.content} snapshot={data} />,
    );
    act(() => {
      fireEvent.click(tab(r.container, "Intelligence"));
    });
    expect(r.container.querySelector("#i-market .pchart svg")).not.toBeNull();
    expect(
      r.container.querySelectorAll("[aria-label='Event study'] tbody tr").length,
    ).toBeGreaterThan(5);
  });
});

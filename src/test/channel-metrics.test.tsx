import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { Dashboard } from "@/dash/Dashboard";
import { fmt, metricFitsChannel, shownMetrics } from "@/dash/lib";
import type { Data } from "@/dash/types";

import { DATASETS, type Set } from "./datasets";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

// A follower count belongs to one channel on one platform. Matching on the handle alone put Instagram's
// 256K followers on Martı's TikTok card (same handle on both), dated and plausible, where no TikTok count
// is public at all. Nothing else in the suite can see that: the page is full, the colours are right, no
// key is lost. So the attribution itself is tested here.
const cards = (set: Set) => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(set.today + "T12:00:00"));
  const r = render(<Dashboard config={set.config} content={set.content} snapshot={set.data} />);
  const out: Record<string, string> = {};
  r.container.querySelectorAll(".chan").forEach((c) => {
    const key = `${c.querySelector(".acct")?.textContent} · ${c.querySelector(".plat")?.textContent}`;
    out[key] = c.querySelector(".row b")?.textContent ?? "";
  });
  const audience = [...r.container.querySelectorAll(".aud .a .eyebrow")].map((e) => e.textContent);
  return { out, audience };
};

const withChannels = (channels: Data["channels"], metrics: Data["metrics"]): Set => ({
  ...DATASETS.example,
  data: { ...DATASETS.example.data, channels, metrics },
});
const ch = (id: string, account: string, platform: string, followers: number | null) => ({
  ...DATASETS.example.data.channels[0]!,
  id,
  account,
  platform,
  followers,
});
const reading = (id: string, account: string, value: number, platform?: string) => ({
  id,
  date: "2026-10-15",
  metric: "followers",
  account,
  value,
  source: "Platform analytics",
  ...(platform ? { platform } : {}),
});

describe("follower metrics are attributed to one channel", () => {
  it("matches on platform as well as account", () => {
    const ig = { id: "ig", account: "@marti", platform: "Instagram" },
      tt = { id: "tt", account: "@marti", platform: "TikTok" },
      all = [ig, tt];
    expect(metricFitsChannel({ account: "@marti", platform: "Instagram" }, ig, all)).toBe(true);
    expect(metricFitsChannel({ account: "@marti", platform: "instagram " }, ig, all)).toBe(true);
    expect(metricFitsChannel({ account: "@marti", platform: "Instagram" }, tt, all)).toBe(false);
    // No platform, and the handle is shared: it belongs to neither.
    expect(metricFitsChannel({ account: "@marti" }, ig, all)).toBe(false);
    expect(metricFitsChannel({ account: "@marti" }, tt, all)).toBe(false);
    // No platform, handle used once: fine, as before. The channel id always identifies it.
    expect(
      metricFitsChannel({ account: "@x" }, { id: "x", account: "@x" }, [{ account: "@x" }]),
    ).toBe(true);
    expect(metricFitsChannel({ account: "tt" }, tt, all)).toBe(true);
  });

  it("never shows Instagram's followers on the TikTok card when both use one handle", () => {
    const { out, audience } = cards(
      withChannels(
        [ch("ig", "@martiturkiye", "Instagram", null), ch("tt", "@martiturkiye", "TikTok", null)],
        [reading("m1", "@martiturkiye", 256000, "Instagram")],
      ),
    );
    expect(out["@martiturkiye · Instagram"]).toBe(fmt(256000));
    expect(out["@martiturkiye · TikTok"]).toBe("—");
    expect(audience).toEqual(["@martiturkiye · Instagram"]);
  });

  it("does not guess when a shared handle's reading names no platform", () => {
    const { out } = cards(
      withChannels(
        [ch("ig", "@martiturkiye", "Instagram", 250000), ch("tt", "@martiturkiye", "TikTok", null)],
        [reading("m1", "@martiturkiye", 256000)],
      ),
    );
    expect(out["@martiturkiye · Instagram"]).toBe(fmt(250000)); // its own figure, not the unplaced reading
    expect(out["@martiturkiye · TikTok"]).toBe("—");
  });

  it("gives the example's LinkedIn and YouTube, which share a handle, their own counts", () => {
    const { out, audience } = cards(DATASETS.example);
    expect(out["Example Lithium · LinkedIn"]).toBe(fmt(4210));
    expect(out["Example Lithium · YouTube"]).toBe(fmt(640)); // was 4,210: LinkedIn's
    expect(audience).toContain("Example Lithium · LinkedIn");
    expect(audience).toContain("Example Lithium · YouTube");
  });
});

// The schema stores any metric name, but the views read only a few. Every other name is listed under
// "Other recorded metrics", so a stored figure is never silently shown nowhere (Martı).
describe("metric names the views do not read", () => {
  const otherRows = (set: Set) => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(set.today + "T12:00:00"));
    const r = render(<Dashboard config={set.config} content={set.content} snapshot={set.data} />);
    return [...r.container.querySelectorAll("[data-module='other-metrics'] tbody tr")].map((tr) =>
      [...tr.querySelectorAll("td")].map((td) => td.textContent),
    );
  };

  it("lists an unread metric with its account, latest value, date and source", () => {
    const rows = otherRows(
      withChannels(DATASETS.example.data.channels, [
        ...DATASETS.example.data.metrics,
        {
          ...reading("v1", "@martiturkiye", 1200, "TikTok"),
          metric: "video_views",
          date: "2026-10-08",
        },
        { ...reading("v2", "@martiturkiye", 1500, "TikTok"), metric: "video_views" },
      ]),
    );
    expect(rows).toEqual([
      [
        "Video views",
        "@martiturkiye · TikTok",
        fmt(1500),
        expect.any(String),
        "Platform analytics",
      ],
    ]);
  });

  it.each(Object.entries(DATASETS))("leaves no metric of dataset %s unshown", (_n, set) => {
    const shown = shownMetrics(set.config.funnel);
    const unread = new Set(set.data.metrics.map((m) => m.metric).filter((n) => !shown.has(n)));
    const listed = new Set(otherRows(set).map((r) => r[0]));
    expect(listed.size).toBe(unread.size);
  });
});

// A handle is not an identity. COPR ('Idaho Copper' on Facebook and LinkedIn, '@idahocoppercorp' on X and
// YouTube) and QUCY ('Quantum Cyber' on LinkedIn and YouTube) share handles across channels and had no
// follower readings yet: their first reading without a platform would belong to no card (the engine will
// not guess) and merge two platforms in the Audience chart. This runs on every dataset, the active one
// included, so the reading fails here instead of on a rendered page.
describe.each(Object.entries(DATASETS))(
  "follower readings name a platform where a handle is shared, dataset %s",
  (_n, s) => {
    it("has none that a shared handle makes ambiguous", () => {
      const channels = s.data.channels;
      const shared = new Set(
        channels.map((c) => c.account).filter((a, i, all) => all.indexOf(a) !== i),
      );
      const ambiguous = s.data.metrics
        .filter(
          (m) => m.metric === "followers" && !m.platform && m.account && shared.has(m.account),
        )
        .filter((m) => !channels.some((c) => c.id === m.account))
        .map(
          (m) =>
            `${m.id}: "${m.account}" is used by ${channels
              .filter((c) => c.account === m.account)
              .map((c) => c.platform)
              .join(" and ")}; add platform`,
        );
      expect(ambiguous).toEqual([]);
    });
  },
);

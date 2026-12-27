import { describe, expect, it } from "vitest";
import {
  DAILY_CAP, KEEP_PER_ACCOUNT, MIN_GAP_MS, advance, daysToCover, dueNow, emptySweep,
  estimatedSpend, mergeAccount, nextHandle, noteError, prune, rollDay, sweptPosts, utcDay,
} from "./sweep-plan";
import type { XPost } from "@/xdata/x-data";

const post = (id: string, createdAt: string): XPost => ({
  id, text: `post ${id}`, createdAt, likes: 0, reposts: 0, replies: 0, quotes: 0,
  bookmarks: 0, impressions: 0, profileClicks: null, linkClicks: null,
});
const T = Date.parse("2026-12-27T12:00:00.000Z");

describe("the daily allowance", () => {
  it("resets at midnight UTC and never carries an unused allowance forward", () => {
    const used = { ...emptySweep(), day: "2026-12-26", readToday: DAILY_CAP };
    expect(rollDay(used, T)).toMatchObject({ day: "2026-12-27", readToday: 0 });
  });
  it("leaves the counter alone inside the same day", () => {
    const used = { ...emptySweep(), day: utcDay(T), readToday: 7 };
    expect(rollDay(used, T).readToday).toBe(7);
  });
  it("stops reading once the cap is spent, which is what bounds the spend", () => {
    const spent = { ...emptySweep(), day: utcDay(T), readToday: DAILY_CAP, lastReadAt: T - 10 * MIN_GAP_MS };
    expect(dueNow(spent, T)).toBe(false);
  });
  it("spaces reads out instead of firing the day's allowance at once", () => {
    const justRead = { ...emptySweep(), day: utcDay(T), readToday: 1, lastReadAt: T - 60_000 };
    expect(dueNow(justRead, T)).toBe(false);
    expect(dueNow({ ...justRead, lastReadAt: T - MIN_GAP_MS }, T)).toBe(true);
  });
  it("reads on a cold start", () => {
    expect(dueNow({ ...emptySweep(), day: utcDay(T) }, T)).toBe(true);
  });
});

describe("the rotation", () => {
  it("walks the list in order and wraps around", () => {
    const s = emptySweep();
    expect(nextHandle(["a", "b", "c"], s, new Set())).toBe("a");
    expect(nextHandle(["a", "b", "c"], { ...s, cursor: 1 }, new Set())).toBe("b");
    expect(nextHandle(["a", "b", "c"], { ...s, cursor: 4 }, new Set())).toBe("b");
  });
  it("skips accounts the X Data bundle already reads in full", () => {
    expect(nextHandle(["cantonsignals", "acme"], emptySweep(), new Set(["cantonsignals"]))).toBe("acme");
  });
  it("returns nothing when every handle is skipped", () => {
    expect(nextHandle(["cantonsignals"], emptySweep(), new Set(["cantonsignals"]))).toBeNull();
  });
  it("advances the cursor, the day's count and the running total together", () => {
    expect(advance(emptySweep(), T)).toMatchObject({ cursor: 1, readToday: 1, lastReadAt: T, totalReads: 1 });
  });
});

describe("what is stored", () => {
  const acct = (handle: string, posts: XPost[]) => ({ handle, fetchedAt: "2026-12-27T12:00:00.000Z", posts });

  it("keeps only the newest posts per account, so the record cannot grow without bound", () => {
    const many = Array.from({ length: KEEP_PER_ACCOUNT + 5 }, (_, i) =>
      post(String(i), `2026-12-${String(i + 1).padStart(2, "0")}T00:00:00.000Z`));
    const s = mergeAccount(emptySweep(), acct("Acme", many));
    expect(s.accounts["acme"]!.posts).toHaveLength(KEEP_PER_ACCOUNT);
    expect(s.accounts["acme"]!.posts[0]!.id).toBe(String(KEEP_PER_ACCOUNT + 4));
  });
  it("clears a past error once the account reads cleanly", () => {
    const failed = noteError(emptySweep(), "Acme", "X [429] rate limited");
    expect(failed.errors["acme"]).toContain("429");
    expect(mergeAccount(failed, acct("Acme", [])).errors["acme"]).toBeUndefined();
  });
  it("drops a company the registry no longer lists", () => {
    const s = mergeAccount(noteError(emptySweep(), "gone", "x"), acct("Acme", [post("1", "2026-12-20T00:00:00.000Z")]));
    const kept = prune(s, ["acme"]);
    expect(Object.keys(kept.accounts)).toEqual(["acme"]);
    expect(kept.errors["gone"]).toBeUndefined();
  });
  it("returns every swept post newest first, tagged with its handle", () => {
    let s = mergeAccount(emptySweep(), acct("A", [post("old", "2026-12-01T00:00:00.000Z")]));
    s = mergeAccount(s, acct("B", [post("new", "2026-12-26T00:00:00.000Z")]));
    expect(sweptPosts(s).map((p) => [p.handle, p.post.id])).toEqual([["B", "new"], ["A", "old"]]);
  });
});

describe("the budget, stated honestly", () => {
  it("prices a day at the approved rate", () => {
    expect(estimatedSpend(DAILY_CAP)).toBeCloseTo(1.5, 2);
  });
  it("prices a full 452-account directory sweep", () => {
    expect(estimatedSpend(452)).toBeCloseTo(27.12, 2);
  });
  it("says how long full coverage takes at the current cap", () => {
    expect(daysToCover(452)).toBe(19);
    expect(daysToCover(0)).toBe(0);
  });
});

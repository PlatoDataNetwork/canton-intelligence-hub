import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { BTC_ID, CC_ID, DAY_MS, LINK_ID, STABLECOIN_IDS, buildFactorModel, dailyLogReturns, invert, olsHac, type Fit, type PriceHistory, type PricePoint } from "./factor-model";

/**
 * Reference values come from the committed archive with the sample pinned to an end date of
 * 2026-12-06. The page itself uses whatever the file carries, so its live numbers move when the
 * file is refreshed; these do not.
 */
const END = "2026-12-06";
const archive = JSON.parse(readFileSync(resolve(process.cwd(), "public/canton/data/canton-index-history.json"), "utf8")) as PriceHistory;
const model = buildFactorModel(archive, { end: END });
const TOL = 0.0005;
const term = (f: Fit | null, key: string) => { const t = f?.terms.find((x) => x.key === key); if (!t) throw new Error(`missing ${key}`); return t; };
const near = (actual: number, expected: number, tol = TOL) => expect(Math.abs(actual - expected)).toBeLessThanOrEqual(tol);

describe("complete factor model · reference values (end date 2026-12-06)", () => {
  it("uses 188 daily returns dated 2026-06-02 to 2026-12-06", () => {
    for (const f of [model.cc.twoFactor, model.cc.btcOnly, model.basket.twoFactor, model.basket.btcOnly]) {
      expect(f?.n).toBe(188); expect(f?.from).toBe("2026-06-02"); expect(f?.to).toBe("2026-12-06");
    }
    expect(model.archiveEnd).toBe("2026-12-06");
  });
  it("Canton Coin, two factors", () => {
    const f = model.cc.twoFactor;
    near(term(f, "const").coef, -0.0029); near(term(f, "const").se, 0.0023);
    near(term(f, "btc").coef, 0.3245); near(term(f, "btc").se, 0.12); near(term(f, "btc").t, 2.7, 0.005);
    near(term(f, "link").coef, 0.4583); near(term(f, "link").se, 0.0921); near(term(f, "link").t, 4.98, 0.005);
    near(f?.r2 ?? NaN, 0.3257); near(f?.adjR2 ?? NaN, 0.3184);
  });
  it("Ecosystem basket, two factors", () => {
    const f = model.basket.twoFactor;
    near(term(f, "const").coef, -0.0018); near(term(f, "const").se, 0.0012);
    near(term(f, "btc").coef, 0.4179); near(term(f, "btc").se, 0.12); near(term(f, "btc").t, 3.48, 0.005);
    near(term(f, "link").coef, 0.2921); near(term(f, "link").se, 0.0765); near(term(f, "link").t, 3.82, 0.005);
    near(f?.r2 ?? NaN, 0.5285); near(f?.adjR2 ?? NaN, 0.5234);
  });
  it("VIF is 2.20 for both factors", () => {
    for (const f of [model.cc.twoFactor, model.basket.twoFactor]) { near(f?.vif["btc"] ?? NaN, 2.2, 0.005); near(f?.vif["link"] ?? NaN, 2.2, 0.005); }
  });
  it("Bitcoin-only models", () => {
    near(term(model.cc.btcOnly, "btc").coef, 0.8036); near(term(model.cc.btcOnly, "btc").se, 0.1365); near(model.cc.btcOnly?.r2 ?? NaN, 0.2511);
    near(term(model.basket.btcOnly, "btc").coef, 0.7233); near(term(model.basket.btcOnly, "btc").se, 0.0696); near(model.basket.btcOnly?.r2 ?? NaN, 0.46);
  });
  it("basket membership is decided by coverage: 10 tokens, houdini-swap and trakx drop out", () => {
    expect(model.basketIds).toHaveLength(10);
    expect([...model.basketDropped].sort()).toEqual(["houdini-swap", "trakx"]);
  });
  it("implied CIPX sensitivity is the 50/50 blend of the two estimates", () => {
    expect(model.implied?.btc).toBeCloseTo(0.5 * term(model.cc.twoFactor, "btc").coef + 0.5 * term(model.basket.twoFactor, "btc").coef, 12);
    expect(model.implied?.link).toBeCloseTo(0.5 * term(model.cc.twoFactor, "link").coef + 0.5 * term(model.basket.twoFactor, "link").coef, 12);
  });
  it("labels evidence by p value", () => {
    expect(term(model.cc.twoFactor, "btc").verdict).toBe("Clear");
    expect(term(model.cc.twoFactor, "const").verdict).toBe("Not distinguishable from zero");
  });
});

const T0 = Date.parse("2026-01-01T00:00:00Z");
/** Deterministic pseudo-random walk so synthetic series are reproducible. */
function walk(seed: number, days: number, skip: number[] = []): PricePoint[] {
  let s = seed; let p = 100;
  const out: PricePoint[] = [];
  for (let i = 0; i < days; i++) {
    s = (s * 1664525 + 1013904223) % 4294967296;
    p *= 1 + (s / 4294967296 - 0.5) * 0.06;
    if (!skip.includes(i)) out.push([T0 + i * DAY_MS, p]);
  }
  return out;
}

describe("complete factor model · data rules", () => {
  it("never bridges a gap: no return on the day after a missing price", () => {
    const r = dailyLogReturns([[T0, 10], [T0 + DAY_MS, 11], [T0 + 3 * DAY_MS, 12], [T0 + 4 * DAY_MS, 13]]);
    expect([...r.keys()]).toEqual([T0 + DAY_MS, T0 + 4 * DAY_MS]);
    expect(r.get(T0 + DAY_MS)).toBeCloseTo(Math.log(11 / 10), 12);
  });
  it("drops the partial last day and any other non-midnight point", () => {
    const r = dailyLogReturns([[T0, 10], [T0 + DAY_MS, 11], [T0 + DAY_MS + 45_680_000, 99]]);
    expect([...r.keys()]).toEqual([T0 + DAY_MS]);
    const last = archive.prices[CC_ID]?.at(-1);
    expect((last?.[0] ?? 0) % DAY_MS).not.toBe(0);
    expect(buildFactorModel(archive).cc.twoFactor?.to).toBe("2026-12-06");
  });
  it("excludes stablecoins, the factors and Canton Coin from the basket", () => {
    const prices: Record<string, PricePoint[]> = { [BTC_ID]: walk(1, 100), [LINK_ID]: walk(2, 100), [CC_ID]: walk(3, 100), alpha: walk(4, 100), gappy: walk(5, 100, [40]) };
    for (const [i, id] of STABLECOIN_IDS.entries()) prices[id] = walk(10 + i, 100);
    const m = buildFactorModel({ prices });
    expect(m.basketIds).toEqual(["alpha"]);
    expect(m.basketDropped).toEqual(["gappy"]);
    expect(m.basket.twoFactor?.n).toBe(99);
  });
  it("returns not enough data under 60 observations", () => {
    const m = buildFactorModel({ prices: { [BTC_ID]: walk(1, 60), [LINK_ID]: walk(2, 60), [CC_ID]: walk(3, 60), alpha: walk(4, 60) } });
    expect(m.cc.twoFactor).toBeNull(); expect(m.cc.btcOnly).toBeNull(); expect(m.basket.twoFactor).toBeNull(); expect(m.implied).toBeNull();
    expect(buildFactorModel(null).cc.twoFactor).toBeNull();
  });
  it("returns not enough data for singular input", () => {
    const same = walk(1, 100);
    const m = buildFactorModel({ prices: { [BTC_ID]: same, [LINK_ID]: same, [CC_ID]: walk(3, 100), alpha: walk(4, 100) } });
    expect(m.cc.twoFactor).toBeNull(); expect(m.implied).toBeNull();
    expect(m.cc.btcOnly).not.toBeNull();
    expect(invert([[1, 2], [2, 4]])).toBeNull();
    const flat = Array.from({ length: 80 }, () => 0.01);
    expect(olsHac(Array.from({ length: 80 }, (_, i) => Math.sin(i)), [flat])).toBeNull();
  });
});

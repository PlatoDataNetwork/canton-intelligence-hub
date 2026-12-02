import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

type Observation = {
  revenue24h: number;
  revenue30d: number;
  dailyStart: string;
  dailyEndExclusive: string;
  windowStart: string;
  windowEndExclusive: string;
  dailyRevenue: Array<{ timestamp: number; usd: number }>;
  excludedCurrentDay: { timestamp: number; usd: number };
};
const observed = JSON.parse(readFileSync('public/canton/data/canton-economics-review-2026-12-02.json', 'utf8')) as Observation;

describe('Dated Canton app-revenue observation', () => {
  it('reconciles the 30-day revenue to the exact daily source values', () => {
    expect(observed.dailyRevenue).toHaveLength(30);
    expect(Math.round(observed.dailyRevenue.reduce((sum, day) => sum + day.usd, 0) * 100) / 100).toBe(193515.61);
    expect(observed.revenue30d).toBe(193515.61);
    expect(observed.windowStart).toBe('2026-11-02T00:00:00Z');
    expect(observed.windowEndExclusive).toBe('2026-12-02T00:00:00Z');
    for (const [index, day] of observed.dailyRevenue.entries()) {
      expect(day.timestamp * 1000).toBe(Date.parse(observed.windowStart) + index * 86400000);
    }
  });

  it('uses the completed December 1 bucket for the 24-hour figure', () => {
    const last = observed.dailyRevenue.at(-1);
    expect(last?.usd).toBe(5978.09);
    expect(observed.revenue24h).toBe(5978.09);
    expect(observed.dailyStart).toBe('2026-12-01T00:00:00Z');
    expect(observed.dailyEndExclusive).toBe('2026-12-02T00:00:00Z');
    expect(last?.timestamp).toBe(Date.parse(observed.dailyStart) / 1000);
  });

  it('excludes the separately returned December 2 bucket from both totals', () => {
    expect(observed.excludedCurrentDay.timestamp).toBe(Date.parse('2026-12-02T00:00:00Z') / 1000);
    expect(observed.excludedCurrentDay.usd).toBe(6446.09);
    expect(observed.dailyRevenue.some(day => day.timestamp === observed.excludedCurrentDay.timestamp)).toBe(false);
  });
});
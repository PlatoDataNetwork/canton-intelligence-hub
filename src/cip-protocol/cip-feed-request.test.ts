import { describe, expect, it } from 'vitest';
import { createPriceReader } from './cip-feed-request';

describe('shared price reads', () => {
  it('uses one request for simultaneous panels and reuses the fresh answer', async () => {
    let calls = 0, clock = 0;
    const read = createPriceReader(async () => { calls++; return { currentLevel: 973.12 }; }, () => clock);
    const [hero, ticker, constituents] = await Promise.all([read(), read(), read()]);
    expect(calls).toBe(1);
    expect(hero?.currentLevel).toBe(973.12);
    expect(ticker).toBe(hero);
    expect(constituents).toBe(hero);
    await read();
    expect(calls).toBe(1);
    clock = 5_000;
    await read();
    expect(calls).toBe(2);
  });
  it('preserves a successful archived reply and retries failed reads', async () => {
    let calls = 0;
    const read = createPriceReader(async () => ++calls === 1 ? null : { currentLevel: 972, liveError: true });
    expect(await read()).toBeNull();
    expect(await read()).toEqual({ currentLevel: 972, liveError: true });
    expect(calls).toBe(2);
  });
});
import { describe, expect, it } from 'vitest';
import { RESEARCH_SLIDES, boundedSlide } from '../research-deck/slides';
import { FEATURED_PLAYERS, REVIEW_POWER_25 } from '../research-deck/players';
describe('20-slide Canton Deep Research review', () => {
  it('keeps the requested deck to exactly 20 slides', () => { expect(RESEARCH_SLIDES).toHaveLength(20); });
  it('excludes Hypernative from the review roster', () => {
    expect(REVIEW_POWER_25.some(player => player.id === 'hypernative')).toBe(false);
  });
  it('includes 25 distinct players in Power 25', () => {
    expect(REVIEW_POWER_25).toHaveLength(25);
    expect(new Set(REVIEW_POWER_25.map(player => player.id)).size).toBe(25);
  });
  it('adds three companies to the five retained featured players', () => {
    expect(FEATURED_PLAYERS).toHaveLength(8);
    for (const name of ['Broadridge', 'Euroclear', 'Chainlink']) {
      expect(FEATURED_PLAYERS.some(player => player[0] === name)).toBe(true);
    }
  });
  it('keeps navigation inside the deck', () => {
    expect(boundedSlide(0)).toBe(1);
    expect(boundedSlide(21)).toBe(20);
    expect(boundedSlide(12)).toBe(12);
    expect(boundedSlide(Number.NaN)).toBe(1);
  });
});
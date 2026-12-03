import { describe, expect, it } from 'vitest';
import { RESEARCH_SLIDES, boundedSlide } from '../research-deck/slides';
describe('20-slide Canton Deep Research review', () => {
  it('keeps the requested deck to exactly 20 slides', () => { expect(RESEARCH_SLIDES).toHaveLength(20); });
  it('keeps navigation inside the deck', () => {
    expect(boundedSlide(0)).toBe(1);
    expect(boundedSlide(21)).toBe(20);
    expect(boundedSlide(12)).toBe(12);
    expect(boundedSlide(Number.NaN)).toBe(1);
  });
});
import { describe, expect, it } from 'vitest';
import { RESEARCH_SLIDES, boundedSlide, COVER_FOOTER, COVER_TOPICS } from '../research-deck/slides';
import { FEATURED_PLAYERS, REVIEW_POWER_25 } from '../research-deck/players';
describe('19-slide Canton Deep Research review', () => {
  it('keeps the requested deck to exactly 19 slides', () => { expect(RESEARCH_SLIDES).toHaveLength(19); });
  it('leaves the Social footprint slide out of the deck', () => {
    expect(RESEARCH_SLIDES.some(slide => slide.kicker === 'Social footprint' || slide.title === 'The ecosystem’s online presence')).toBe(false);
  });
  it('keeps the cover copy the user asked for', () => {
    const cover = RESEARCH_SLIDES[0];
    expect(cover?.kicker).toBe('Independent Research');
    expect(cover?.summary).toBe('Open Source Intelligence');
    expect(COVER_FOOTER).toBe('Infiniti Markets LLC. Open Source Intelligence. canton.w3ai.io. All Rights Reserved @2026.');
    expect(COVER_TOPICS).toEqual(['Privacy', 'Open Source', 'Innovations', 'Economics']);
  });
  it('keeps Hypernative in Canton Power 25', () => {
    expect(REVIEW_POWER_25.some(player => player.id === 'hypernative')).toBe(true);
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
    expect(boundedSlide(20)).toBe(19);
    expect(boundedSlide(12)).toBe(12);
    expect(boundedSlide(Number.NaN)).toBe(1);
  });
});
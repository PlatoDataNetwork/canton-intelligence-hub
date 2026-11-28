import { describe, expect, it } from 'vitest';
import { isAtlasOverview } from './overview-routes';

describe('Overview destinations', () => {
  it('uses the original Overview on the main dashboard and Overview URL', () => {
    expect(isAtlasOverview('/overview')).toBe(false);
    expect(isAtlasOverview('/app/')).toBe(false);
    expect(isAtlasOverview('/overview')).toBe(false);
    expect(isAtlasOverview('/overview-original')).toBe(false);
  });
  it('keeps the digital design at its backup URLs', () => {
    expect(isAtlasOverview('/overview-digital')).toBe(true);
    expect(isAtlasOverview('/overview-preview')).toBe(true);
    expect(isAtlasOverview('/registry')).toBe(false);
  });
});

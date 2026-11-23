import { describe, expect, it } from 'vitest';
import { isAtlasOverview } from './overview-routes';

describe('Overview destinations', () => {
  it('uses the original Overview on the main dashboard and Overview URL', () => {
    expect(isAtlasOverview('/app')).toBe(false);
    expect(isAtlasOverview('/app/')).toBe(false);
    expect(isAtlasOverview('/app/overview')).toBe(false);
    expect(isAtlasOverview('/app/overview-original')).toBe(false);
  });
  it('keeps the digital design at its backup URLs', () => {
    expect(isAtlasOverview('/app/overview-digital')).toBe(true);
    expect(isAtlasOverview('/app/overview-preview')).toBe(true);
    expect(isAtlasOverview('/app/registry')).toBe(false);
  });
});

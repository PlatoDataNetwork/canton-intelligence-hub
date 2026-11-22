import { describe, expect, it } from 'vitest';
import { isAtlasOverview } from './overview-routes';

describe('approved Overview destinations', () => {
  it('uses the approved design on the main dashboard and Overview URL', () => {
    expect(isAtlasOverview('/app')).toBe(true);
    expect(isAtlasOverview('/app/')).toBe(true);
    expect(isAtlasOverview('/app/overview')).toBe(true);
  });
  it('retains the original renderer at its backup URL', () => {
    expect(isAtlasOverview('/app/overview-original')).toBe(false);
  });
  it('keeps the existing preview and leaves other pages unchanged', () => {
    expect(isAtlasOverview('/app/overview-preview')).toBe(true);
    expect(isAtlasOverview('/app/registry')).toBe(false);
  });
});
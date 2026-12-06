import { describe, expect, it } from 'vitest';
import { uniqueSources, profileHref, REVIEW_PROJECT_ID } from './profile-data';

describe('consolidated company review', () => {
  it('uses only Canton Signals as the test company', () => {
    expect(REVIEW_PROJECT_ID).toBe('canton-signals');
  });
  it('keeps one source per address when Registry and Showcase share it', () => {
    const url = 'https://github.com/PlatoDataNetwork/canton-intelligence-hub';
    expect(uniqueSources([{ label: 'Registry', url }, { label: 'Showcase', url: `${url}/` }])).toEqual([{ label: 'Registry', url }]);
  });
  it('preserves distinct evidence and excludes unsafe source addresses', () => {
    const first = { label: 'Directory', url: 'https://cctools.network/ecosystem/canton-signals' };
    const second = { label: 'About', url: 'https://canton.w3ai.io/about' };
    expect(uniqueSources([first, second, { label: 'Unsafe', url: 'javascript:alert(1)' }])).toEqual([first, second]);
  });
  it('keeps first-party company links on the serving host', () => {
    expect(profileHref('https://canton.w3ai.io/api-docs?v=v2')).toBe('/api-docs?v=v2');
    expect(profileHref('https://github.com/PlatoDataNetwork/canton-intelligence-hub')).toBe('https://github.com/PlatoDataNetwork/canton-intelligence-hub');
  });
});
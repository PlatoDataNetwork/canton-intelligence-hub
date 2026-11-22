import { describe, expect, it } from 'vitest';
import { parseFigure, toAppHref } from './overview-adapter';
describe('overview adapter', () => {
  it('parses grouped figures', () => expect(parseFigure('11,793')).toBe(11793));
  it('keeps decimals', () => expect(parseFigure('95.9')).toBe(95.9));
  it('treats missing figures as unavailable, not zero', () => expect(parseFigure('—')).toBeNull());
  it('maps legacy hash links to app routes', () => expect(toAppHref("CIH.hash='#/registry?util=Payments'")).toBe('/app/registry?util=Payments'));
});

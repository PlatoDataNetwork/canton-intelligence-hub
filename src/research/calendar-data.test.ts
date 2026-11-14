import { describe, expect, it } from 'vitest';
import { normalizeSchedule, normalizeLuma, foundationDate } from './calendar-data';
const event = { id: '1', title: 'Official upgrade', start: '2026-11-16', end: '2026-11-16', description: '', status: 'Confirmed', network: 'MainNet', type: 'Weekly Upgrades' };
describe('Officially planned Canton events', () => {
  it('converts official Eastern board times to UTC in winter and summer', () => {
    expect(foundationDate('2026-11-17 09:00')).toBe('2026-11-17T14:00:00.000Z');
    expect(foundationDate('2026-07-17 09:00')).toBe('2026-07-17T13:00:00.000Z');
  });
  it('preserves official dates and confirmed status', () => {
    expect(normalizeSchedule([event])[0]).toMatchObject({ start: '2026-11-16', status: 'Confirmed', source: 'Canton Foundation' });
  });
  it('never promotes an unconfirmed plan to confirmed', () => {
    expect(normalizeSchedule([{ ...event, status: 'To be confirmed' }])[0]?.status).toBe('Tentative');
  });
  it('keeps cancelled events distinguishable', () => {
    expect(normalizeSchedule([{ ...event, status: 'Cancelled' }])[0]?.status).toBe('Cancelled');
  });
  it('does not invent events for an empty official community calendar', () => {
    expect(normalizeLuma('<script id="__NEXT_DATA__">' + JSON.stringify({ props: { pageProps: { initialData: { data: { upcoming: { entries: [], has_more: false } } } } } }) + '</script>')).toEqual([]);
  });
  it('rejects undated events rather than guessing their date', () => {
    expect(() => normalizeSchedule([{ ...event, start: 'TBC' }])).toThrow();
  });
});
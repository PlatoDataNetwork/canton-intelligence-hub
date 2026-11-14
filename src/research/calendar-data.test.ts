import { describe, expect, it } from 'vitest';
import { normalizeSchedule, normalizeLuma, foundationDate, deduplicateEvents, reconcileEvents } from './calendar-data';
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
  it('deduplicates matching official listings and retains attribution', () => {
    const first = normalizeSchedule([event])[0];
    if (!first) throw new Error('Missing fixture');
    const result = deduplicateEvents([first, { ...first, id: 'luma-1', source: 'Canton Network', url: 'https://luma.com/example' }]);
    expect(result).toHaveLength(1);
    expect(result[0]?.aliases).toEqual(['sv-1', 'luma-1']);
    expect(result[0]?.sources).toHaveLength(2);
  });
  it('retains explicit cancellation on duplicate listings', () => {
    expect(deduplicateEvents(normalizeSchedule([event, { ...event, status: 'Cancelled' }]))[0]?.status).toBe('Cancelled');
  });
  it('replaces the old date on reschedule and records its previous date', () => {
    const result = reconcileEvents(normalizeSchedule([event]), normalizeSchedule([{ ...event, start: '2026-11-23', end: '2026-11-23' }]));
    expect(result).toHaveLength(1);
    expect(result[0]).toMatchObject({ start: '2026-11-23', previousStart: '2026-11-16' });
  });
  it('does not infer cancellation from a removed listing', () => {
    expect(reconcileEvents(normalizeSchedule([event]), [])).toEqual([]);
  });
  it('reads explicit cancellations from the official community calendar', () => {
    const html = '<script id="__NEXT_DATA__">' + JSON.stringify({ props: { pageProps: { initialData: { data: { upcoming: { entries: [{ event: { api_id: '1', name: 'Community event', start_at: '2026-11-16', end_at: '2026-11-16', url: 'example', is_cancelled: true } }], has_more: false } } } } } }) + '</script>';
    expect(normalizeLuma(html)[0]?.status).toBe('Cancelled');
  });
});
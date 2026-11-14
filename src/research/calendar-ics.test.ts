import { describe, it, expect } from 'vitest';
import { subscriptionIcs } from './calendar-ics';
import type { CalendarEvent } from './calendar-data';
const event: CalendarEvent = { id: 'sv-1', title: 'Canton upgrade', start: '2026-11-16', end: '2026-11-16', description: '', status: 'Confirmed', network: 'MainNet', type: 'Upgrade', source: 'Canton Foundation', url: 'https://sv-cal.canton.foundation/' };
describe('Automatically updated subscriptions', () => {
  it('keeps the same UID when dates change', () => {
    const before = subscriptionIcs([event], '2026-11-14T12:00:00Z');
    const after = subscriptionIcs([{ ...event, start: '2026-11-23', end: '2026-11-23' }], '2026-11-14T12:05:00Z');
    expect(before).toContain('UID:sv-1@canton.w3ai.io');
    expect(after).toContain('UID:sv-1@canton.w3ai.io');
    expect(after).toContain('DTSTART;VALUE=DATE:20261123');
    expect(after).not.toContain('DTSTART;VALUE=DATE:20261116');
  });
  it('includes cancellations so subscribers can receive them', () => {
    expect(subscriptionIcs([{ ...event, status: 'Cancelled' }], '2026-11-14T12:00:00Z')).toContain('STATUS:CANCELLED');
  });
  it('exports exclusive all-day end dates and accurate timed UTC values', () => {
    expect(subscriptionIcs([event], '2026-11-14T12:00:00Z')).toContain('DTEND;VALUE=DATE:20261117');
    expect(subscriptionIcs([{ ...event, start: '2026-11-16T14:00:00Z', end: '2026-11-16T15:00:00Z' }], '2026-11-14T12:00:00Z')).toContain('DTEND:20261116T150000Z');
  });
  it('folds long Unicode lines without exceeding 75 octets', () => {
    const text = subscriptionIcs([{ ...event, title: 'Canton 🌐 '.repeat(40) }], '2026-11-14T12:00:00Z');
    expect(text.split('\r\n').every(line => new TextEncoder().encode(line).length <= 75)).toBe(true);
  });
});
import { describe, expect, it } from 'vitest';
import { lastYearOn, readEmbeddedEvents, readIcs } from './calendar-feeds';

const origin = { source: 'Test Foundation', url: 'https://example.org/events' };
const ics = (body: string) => `BEGIN:VCALENDAR\r\nVERSION:2.0\r\n${body}END:VCALENDAR\r\n`;
const event = (lines: string[]) => ['BEGIN:VEVENT', ...lines, 'END:VEVENT', ''].join('\r\n');

describe('official calendar readers', () => {
  it('reads timed events, folded lines, the event link and the place', () => {
    const [e] = readIcs(ics(event(['DTSTART:20270309T170000Z', 'DTEND:20270311T030000Z', 'UID:evt-AbC1@events.lu.ma', 'SUMMARY:Builder Epoch\\, one', 'DESCRIPTION:Get up-to-date information at: https://luma.com/builder', ' -epoch-01\\n\\nAddress', 'LOCATION:900 Marin St\\, San Francisco', 'STATUS:TENTATIVE'])), origin);
    expect(e).toMatchObject({ id: 'luma-evt-AbC1', title: 'Builder Epoch, one', start: '2027-03-09T17:00:00.000Z', end: '2027-03-11T03:00:00.000Z', status: 'Confirmed', source: 'Test Foundation', url: 'https://luma.com/builder-epoch-01' });
    expect(e?.description).toContain('900 Marin St, San Francisco');
  });
  it('moves the exclusive end day of an all-day event back, keeps cancellations, and drops notices and undated rows', () => {
    const events = readIcs(ics(event(['DTSTART;VALUE=DATE:20270201', 'DTEND;VALUE=DATE:20270204', 'UID:evt-1@x', 'SUMMARY:Three days', 'STATUS:CANCELLED'])
      + event(['DTSTART;VALUE=DATE:20300101', 'UID:evt-2@x', 'SUMMARY:Submission Guidelines (not an event)']) + event(['UID:evt-3@x', 'SUMMARY:No date'])), origin);
    expect(events).toMatchObject([{ title: 'Three days', start: '2027-02-01', end: '2027-02-03', status: 'Cancelled', url: origin.url }]);
  });
  it('treats a cut-off or non-calendar answer as unreadable, and an empty calendar as empty', () => {
    expect(() => readIcs('<html>Just a moment...</html>', origin)).toThrow('could not be read');
    expect(() => readIcs('BEGIN:VCALENDAR\r\nBEGIN:VEVENT\r\n', origin)).toThrow('could not be read');
    expect(readIcs(ics(''), origin)).toEqual([]);
  });
  it('reads events embedded in a page render stream once each', () => {
    const record = JSON.stringify({ api_id: 'evt-Z9', name: 'Open {day}', start_at: '2027-01-14T22:00:00.000Z', end_at: '2027-01-14T23:30:00.000Z', url: 'open-day' });
    const push = (s: string) => `<script>self.__next_f.push([1,${JSON.stringify(s)}])</script>`;
    const row = `{"api_id":"evt-Z9","event":${record}}`;
    expect(readEmbeddedEvents(push(row.slice(0, 60)) + push(row.slice(60)) + push(row), origin)).toMatchObject([{ id: 'luma-evt-Z9', title: 'Open {day}', url: 'https://luma.com/open-day' }]);
    expect(() => readEmbeddedEvents('<html></html>', origin)).toThrow('no readable events');
  });
  it('keeps upcoming events and the last year', () => {
    const at = (end: string) => ({ id: end, title: end, start: end, end, description: '', status: 'Confirmed', network: '', type: '', source: '', url: '' });
    expect(lastYearOn([at('2025-01-01'), at('2026-06-01'), at('2027-06-01')], Date.parse('2026-12-25')).map((e) => e.end)).toEqual(['2026-06-01', '2027-06-01']);
  });
});

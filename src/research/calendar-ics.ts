import type { CalendarEvent } from './calendar-data';

const escapeText = (s: string) => s.replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;');
const stamp = (s: string) => new Date(s).toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
function fold(line: string): string {
  let result = '', length = 0;
  for (const char of line) {
    const size = new TextEncoder().encode(char).length;
    if (length + size > 75) { result += '\r\n '; length = 1; }
    result += char; length += size;
  }
  return result;
}
export function subscriptionIcs(events: CalendarEvent[], checkedAt: string): string {
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Canton Open Intelligence//Official Events//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:Canton Official Events', 'X-WR-TIMEZONE:UTC', 'REFRESH-INTERVAL;VALUE=DURATION:PT5M', 'X-PUBLISHED-TTL:PT5M'];
  for (const e of events) {
    const allDay = e.start.length === 10;
    const end = allDay ? new Date(Date.parse(e.end) + 86400000).toISOString().slice(0,10).replace(/-/g, '') : stamp(e.end);
    lines.push('BEGIN:VEVENT', `UID:${escapeText(e.id)}@canton.w3ai.io`, `DTSTAMP:${stamp(checkedAt)}`, `LAST-MODIFIED:${stamp(checkedAt)}`, `DTSTART${allDay ? ';VALUE=DATE:' : ':'}${allDay ? e.start.replace(/-/g,'') : stamp(e.start)}`, `DTEND${allDay ? ';VALUE=DATE:' : ':'}${end}`, `SUMMARY:${escapeText(e.title)}`, `DESCRIPTION:${escapeText(e.description + '\nOfficial source: ' + e.url + (e.previousStart ? '\nPreviously scheduled: ' + e.previousStart : ''))}`, `URL:${e.url.replace(/[\r\n]/g,'')}`, `STATUS:${e.status === 'Cancelled' ? 'CANCELLED' : e.status === 'Tentative' ? 'TENTATIVE' : 'CONFIRMED'}`, 'END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.map(fold).join('\r\n') + '\r\n';
}
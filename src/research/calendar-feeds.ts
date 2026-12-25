// SHARED FILE: identical in every site's repo. Readers for the two machine-readable forms official event calendars publish.
import type { CalendarEvent } from './calendar-data';

type Origin = { source: string; url: string };
const EVENT_ID = /^evt-[A-Za-z0-9]+$/;
const clean = (s: string) => s.replace(/\s+/g, ' ').trim();
const describe = (o: Origin, place?: string) => `Published on the official ${o.source} calendar.${place ? ` Location: ${place}.` : ''} Registration and venue details are available from the organizer.`;

/** 20270309T170000Z -> ISO time; 20270309 -> 2027-03-09. Anything else is unreadable, never guessed. */
function icsDate(line: string): string | null {
  const v = line.slice(line.indexOf(':') + 1).trim();
  const t = v.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/);
  if (t) return `${t[1]}-${t[2]}-${t[3]}T${t[4]}:${t[5]}:${t[6]}.000Z`;
  const d = v.match(/^(\d{4})(\d{2})(\d{2})$/);
  return d ? `${d[1]}-${d[2]}-${d[3]}` : null;
}

/** A calendar subscription (.ics). An all-day event's end day is exclusive in the format, so it is moved back by one day. */
export function readIcs(text: string, origin: Origin): CalendarEvent[] {
  if (!/^BEGIN:VCALENDAR/.test(text.trimStart()) || !/END:VCALENDAR\s*$/.test(text)) throw new Error('Official events calendar could not be read');
  const lines = text.replace(/\r?\n[ \t]/g, '').split(/\r?\n/);
  const out: CalendarEvent[] = [];
  let ev: Record<string, string> | null = null;
  for (const line of lines) {
    if (line === 'BEGIN:VEVENT') { ev = {}; continue; }
    if (!ev) continue;
    if (line !== 'END:VEVENT') { const key = line.match(/^[A-Z-]+/)?.[0]; if (key && !(key in ev)) ev[key] = line; continue; }
    const value = (k: string) => { const l = ev?.[k]; return l ? l.slice(l.indexOf(':') + 1).replace(/\\n/gi, '\n').replace(/\\([,;\\])/g, '$1') : ''; };
    const id = value('UID').split('@')[0] ?? '', title = clean(value('SUMMARY'));
    const start = ev['DTSTART'] ? icsDate(ev['DTSTART']) : null;
    let end = ev['DTEND'] ? icsDate(ev['DTEND']) : start;
    if (start && end && end.length === 10 && end > start) end = new Date(Date.parse(end) - 86_400_000).toISOString().slice(0, 10);
    const place = clean(value('LOCATION'));
    if (id && title && start && end && !/\(not an event\)/i.test(title)) out.push({
      id: `luma-${id}`, title, start, end,
      description: describe(origin, /^https?:/.test(place) ? 'Online' : place),
      status: /cancel/i.test(value('STATUS')) ? 'Cancelled' : 'Confirmed',
      network: 'Community', type: 'Events & conferences', source: origin.source,
      url: value('DESCRIPTION').match(/https:\/\/(?:luma\.com|lu\.ma)\/[A-Za-z0-9_-]+/)?.[0] ?? origin.url,
    });
    ev = null;
  }
  return out;
}

/** The JSON object starting at `at`, or null when it is cut off. */
function objectAt(s: string, at: number): Record<string, unknown> | null {
  let depth = 0, inString = false;
  for (let i = at; i < s.length; i++) {
    const c = s[i];
    if (inString) { if (c === '\\') i++; else if (c === '"') inString = false; continue; }
    if (c === '"') inString = true;
    else if (c === '{') depth++;
    else if (c === '}' && --depth === 0) { try { return JSON.parse(s.slice(at, i + 1)) as Record<string, unknown>; } catch { return null; } }
  }
  return null;
}

/** Event records a Next.js page embeds in its render stream. */
export function readEmbeddedEvents(html: string, origin: Origin): CalendarEvent[] {
  let stream = '';
  for (const m of html.matchAll(/self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)/g)) stream += JSON.parse(m[1] ?? '""') as string;
  const seen = new Map<string, CalendarEvent>();
  for (const m of stream.matchAll(/\{"api_id":"evt-/g)) {
    const e = objectAt(stream, m.index);
    const id = String(e?.['api_id'] ?? ''), title = clean(String(e?.['name'] ?? '')), start = String(e?.['start_at'] ?? ''), end = String(e?.['end_at'] ?? ''), slug = String(e?.['url'] ?? '');
    if (!EVENT_ID.test(id) || !title || !Number.isFinite(Date.parse(start)) || !Number.isFinite(Date.parse(end))) continue;
    seen.set(id, { id: `luma-${id}`, title, start, end, description: describe(origin), status: 'Confirmed', network: 'Community', type: 'Events & conferences', source: origin.source, url: /^[A-Za-z0-9_-]+$/.test(slug) ? `https://luma.com/${slug}` : origin.url });
  }
  if (!seen.size) throw new Error('Official events page lists no readable events');
  return [...seen.values()].sort((a, b) => a.start.localeCompare(b.start));
}

export const icsUrl = (calendarId: string) => `https://api.lu.ma/ics/get?entity=calendar&id=${calendarId}`;

/** Upcoming events plus the last year; older entries only make the saved snapshot heavier. */
export const lastYearOn = (events: CalendarEvent[], now = Date.now()) => events.filter(e => Date.parse(e.end) >= now - 366 * 86_400_000);

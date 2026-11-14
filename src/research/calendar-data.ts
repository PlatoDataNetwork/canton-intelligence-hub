import { z } from 'zod';

const date = z.string().refine(v => Number.isFinite(Date.parse(v)), 'Invalid event date');
const schedule = z.array(z.object({
  id: z.string(), title: z.string(), start: date, end: date,
  description: z.string(), status: z.string(), network: z.string(), type: z.string(),
  minValidatorSpliceVersion: z.string().nullable().optional(), dev: z.boolean().optional(),
}));
export type CalendarEvent = {
  id: string; title: string; start: string; end: string; description: string;
  status: string; network: string; type: string; source: string; url: string; minimumVersion?: string | null;
};
// The Foundation board enters unzoned times in US Eastern, including DST.
export function foundationDate(value: string): string {
  const match = value.match(/^(\d{4}-\d{2}-\d{2}) (\d{2}):(\d{2})$/);
  if (!match) return value;
  const wall = Date.parse(match[1] + 'T' + match[2] + ':' + match[3] + ':00Z');
  let instant = wall;
  const format = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
  for (let i = 0; i < 2; i++) {
    const parts = Object.fromEntries(format.formatToParts(new Date(instant)).map(p => [p.type, p.value]));
    const eastern = Date.parse(`${parts['year']}-${parts['month']}-${parts['day']}T${parts['hour']}:${parts['minute']}:${parts['second']}Z`);
    instant += wall - eastern;
  }
  return new Date(instant).toISOString();
}
export function normalizeSchedule(raw: unknown): CalendarEvent[] {
  return schedule.parse(raw).filter(e => !e.dev).map(e => ({
    id: 'sv-' + e.id, title: e.title, start: foundationDate(e.start), end: foundationDate(e.end),
    description: e.description, status: e.status.toLowerCase() === 'confirmed' ? 'Confirmed' : /cancel/i.test(e.status) ? 'Cancelled' : 'Tentative',
    network: e.network || 'All networks', type: e.type || 'Network operations',
    source: 'Canton Foundation', url: 'https://sv-cal.canton.foundation/?date=' + e.start.slice(0, 10),
    minimumVersion: e.minValidatorSpliceVersion ?? null,
  }));
}
export function normalizeLuma(html: string): CalendarEvent[] {
  const text = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/)?.[1];
  if (!text) throw new Error('Official events calendar could not be read');
  const payload = z.object({ props: z.object({ pageProps: z.object({ initialData: z.object({ data: z.object({
    upcoming: z.object({ entries: z.array(z.object({ event: z.object({
      api_id: z.string(), name: z.string(), start_at: date, end_at: date, url: z.string(),
    }).passthrough() }).passthrough()), has_more: z.boolean() }),
  }).passthrough() }) }) }) }).parse(JSON.parse(text));
  const upcoming = payload.props.pageProps.initialData.data.upcoming;
  if (upcoming.has_more) throw new Error('Official event listing is incomplete; consult source calendar');
  return upcoming.entries.map(({ event: e }) => ({
    id: 'luma-' + e.api_id, title: e.name, start: e.start_at, end: e.end_at,
    description: 'Published on the Canton Network official events calendar. Registration and venue details are available from the organizer.',
    status: 'Confirmed', network: 'Community', type: 'Events & conferences', source: 'Canton Network',
    url: e.url.startsWith('https://luma.com/') || e.url.startsWith('https://lu.ma/') ? e.url : 'https://luma.com/' + e.url.replace(/^\//, ''),
  }));
}
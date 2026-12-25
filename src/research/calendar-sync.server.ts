import { normalizeSchedule, updateCalendarSource, type CalendarEvent, type CalendarSourceSnapshot } from './calendar-data';
import { icsUrl, lastYearOn, readIcs } from './calendar-feeds';

export async function runCalendarSync() {
  const { supabaseAdmin: db } = await import('@/integrations/supabase/client.server');
  const { data, error } = await db.from('calendar_source_snapshots').select('*');
  if (error) throw new Error('Could not read saved calendar sources');
  const sources = [
    { name: 'Canton Foundation', url: 'https://sv-cal.canton.foundation/', feed: 'https://sv-cal.canton.foundation/schedule.json', parse: async (r: Response) => normalizeSchedule(await r.json()) },
    { name: 'Canton Network', url: 'https://luma.com/cantonnetwork', feed: icsUrl('cal-cxPTJBbZipjDb9e'), parse: async (r: Response) => lastYearOn(readIcs(await r.text(), { source: 'Canton Network', url: 'https://luma.com/cantonnetwork' })) },
  ];
  const results = await Promise.all(sources.map(async source => {
    const row = data?.find(s => s.source === source.name);
    const previous: CalendarSourceSnapshot | undefined = row ? { name: row.source, url: row.url, ok: row.ok, checkedAt: row.checked_at, lastSuccessAt: row.last_success_at, events: row.events as unknown as CalendarEvent[] } : undefined;
    let events: CalendarEvent[] = [], ok = false;
    try {
      const response = await fetch(source.feed, { signal: AbortSignal.timeout(15000), cache: 'no-store', headers: { 'User-Agent': 'Mozilla/5.0 (compatible; Signals calendar)' } });
      if (!response.ok) throw new Error('Official source unavailable');
      events = await source.parse(response); ok = true;
    } catch { /* Keep the last successful source snapshot, not an invented cancellation. */ }
    const checkedAt = new Date().toISOString();
    const snapshot = updateCalendarSource(previous, { name: source.name, url: source.url, ok, checkedAt, events });
    const { error: writeError } = await db.from('calendar_source_snapshots').upsert({ source: source.name, url: source.url, ok, checked_at: checkedAt, last_success_at: snapshot.lastSuccessAt, events: JSON.parse(JSON.stringify(snapshot.events)), error: ok ? null : 'Official source unavailable or incomplete' });
    if (writeError) throw new Error('Could not save calendar source');
    return { name: source.name, ok, count: snapshot.events.length, checkedAt };
  }));
  return { sources: results };
}
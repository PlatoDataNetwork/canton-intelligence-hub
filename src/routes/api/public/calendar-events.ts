import { createFileRoute } from '@tanstack/react-router';
import { createClient } from '@supabase/supabase-js';
import { deduplicateEvents, type CalendarEvent } from '@/research/calendar-data';

export const Route = createFileRoute('/api/public/calendar-events')({
  server: { handlers: { GET: async () => {
    const key = process.env['SUPABASE_PUBLISHABLE_KEY'];
    const url = process.env['SUPABASE_URL'];
    if (!key || !url) return Response.json({ error: 'Calendar unavailable' }, { status: 503 });
    const db = createClient(url, key, { auth: { persistSession: false }, global: { fetch: (input, init) => {
      const headers = new Headers(init?.headers);
      if (key.startsWith('sb_') && headers.get('Authorization') === `Bearer ${key}`) headers.delete('Authorization');
      headers.set('apikey', key); return fetch(input, { ...init, headers });
    } } });
    const { data, error } = await db.from('calendar_source_snapshots').select('*');
    if (error || !data?.length) return Response.json({ error: 'Official schedules have not been loaded yet.' }, { status: 503 });
    const sources = data.map(row => ({ name: row.source, url: row.url, ok: row.ok, checkedAt: row.checked_at, lastSuccessAt: row.last_success_at, count: Array.isArray(row.events) ? row.events.length : 0 }));
    const events = deduplicateEvents(data.flatMap(row => row.events as unknown as CalendarEvent[]));
    return Response.json({ checkedAt: sources.map(s => s.checkedAt).sort().at(-1), sources, events }, { headers: { 'Cache-Control': 'public, max-age=30, s-maxage=30' } });
  } } },
});
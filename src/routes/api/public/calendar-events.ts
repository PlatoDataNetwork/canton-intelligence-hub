import { createFileRoute } from '@tanstack/react-router';
import { normalizeSchedule, normalizeLuma, deduplicateEvents } from '@/research/calendar-data';

export const Route = createFileRoute('/api/public/calendar-events')({
  server: { handlers: { GET: async () => {
    const sources = [
      { name: 'Canton Foundation', url: 'https://sv-cal.canton.foundation/', feed: 'https://sv-cal.canton.foundation/schedule.json', parse: async (r: Response) => normalizeSchedule(await r.json()) },
      { name: 'Canton Network', url: 'https://luma.com/cantonnetwork', feed: 'https://luma.com/cantonnetwork', parse: async (r: Response) => normalizeLuma(await r.text()) },
    ];
    const results = await Promise.all(sources.map(async source => {
      try {
        const r = await fetch(source.feed, { signal: AbortSignal.timeout(15000), cache: 'no-store' });
        if (!r.ok) throw new Error('Source unavailable');
        return { name: source.name, url: source.url, ok: true, checkedAt: new Date().toISOString(), events: await source.parse(r) };
      } catch { return { name: source.name, url: source.url, ok: false, checkedAt: new Date().toISOString(), events: [] }; }
    }));
    return Response.json({ checkedAt: new Date().toISOString(), sources: results.map(({ events, ...s }) => ({ ...s, count: events.length })), events: deduplicateEvents(results.flatMap(s => s.events)) }, { status: results.some(s => s.ok) ? 200 : 502, headers: { 'Cache-Control': 'public, max-age=300, s-maxage=300' } });
  } } },
});
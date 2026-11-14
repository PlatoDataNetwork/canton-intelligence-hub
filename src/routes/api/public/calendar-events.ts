import { createFileRoute } from '@tanstack/react-router';

export const Route = createFileRoute('/api/public/calendar-events')({
  server: { handlers: { GET: async () => {
    try {
      const { readCalendarSnapshot } = await import('@/research/calendar-read.server');
      return Response.json(await readCalendarSnapshot(), { headers: { 'Cache-Control': 'public, max-age=30, s-maxage=30' } });
    } catch { return Response.json({ error: 'Calendar unavailable; saved events are unchanged.' }, { status: 503 }); }
  } } },
});
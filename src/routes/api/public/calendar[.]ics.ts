import { createFileRoute } from '@tanstack/react-router';
import { subscriptionIcs } from '@/research/calendar-ics';

export const Route = createFileRoute('/api/public/calendar.ics')({
  server: { handlers: { GET: async () => {
    try {
      const { readCalendarSnapshot } = await import('@/research/calendar-read.server');
      const snapshot = await readCalendarSnapshot();
      if (!snapshot.checkedAt) return new Response('Calendar has not been checked yet', { status: 503 });
      return new Response(subscriptionIcs(snapshot.events, snapshot.checkedAt), { headers: {
        'Content-Type': 'text/calendar; charset=utf-8', 'Content-Disposition': 'inline; filename="canton-official-events.ics"', 'Cache-Control': 'public, max-age=60, s-maxage=60',
      } });
    } catch { return new Response('Calendar is temporarily unavailable; retain your previous calendar.', { status: 503 }); }
  } } },
});
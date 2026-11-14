import { createFileRoute } from '@tanstack/react-router';
import { authenticateCronRequest } from '@/integrations/supabase/cron-auth';

export const Route = createFileRoute('/api/public/calendar-sync')({
  server: { handlers: { POST: async ({ request }) => {
    const denied = await authenticateCronRequest(request);
    if (denied) return denied;
    try {
      const { runCalendarSync } = await import('@/research/calendar-sync.server');
      const result = await runCalendarSync();
      console.info('Calendar scheduled refresh', JSON.stringify(result));
      return Response.json(result, { headers: { 'Cache-Control': 'no-store' } });
    } catch (error) {
      console.error('Calendar scheduled refresh failed', error instanceof Error ? error.message : 'Unknown error');
      return Response.json({ error: 'Calendar refresh failed; previously saved events remain available.' }, { status: 502 });
    }
  }, GET: async () => Response.json({ error: 'Use authenticated POST for Calendar refresh.' }, { status: 405, headers: { Allow: 'POST', 'Cache-Control': 'no-store' } }) } },
});
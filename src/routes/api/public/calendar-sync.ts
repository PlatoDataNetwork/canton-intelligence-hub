import { createFileRoute } from '@tanstack/react-router';
import { authenticateCronRequest } from '@/integrations/supabase/cron-auth';

export const Route = createFileRoute('/api/public/calendar-sync')({
  server: { handlers: { POST: async ({ request }) => {
    const denied = await authenticateCronRequest(request);
    if (denied) return denied;
    try {
      const { runCalendarSync } = await import('@/research/calendar-sync.server');
      return Response.json(await runCalendarSync());
    } catch { return Response.json({ error: 'Calendar refresh failed; saved events are unchanged.' }, { status: 502 }); }
  } } },
});
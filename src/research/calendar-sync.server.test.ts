import { afterEach, describe, expect, it, vi } from 'vitest';
import { runCalendarSync } from './calendar-sync.server';

const state = vi.hoisted(() => ({ rows: [] as Record<string, unknown>[], writes: [] as Record<string, unknown>[] }));
vi.mock('@/integrations/supabase/client.server', () => ({
  supabaseAdmin: {
    from: () => ({
      select: async () => ({ data: state.rows, error: null }),
      upsert: async (row: Record<string, unknown>) => { state.writes.push(row); return { error: null }; },
    }),
  },
}));

afterEach(() => { vi.unstubAllGlobals(); state.rows = []; state.writes = []; });

describe('Calendar refresh persistence during official-source outages', () => {
  it('advances the failed source check, retains its successful events and time, and still saves the healthy source', async () => {
    const savedEvents = [{ id: 'sv-saved', title: 'Saved official event', start: '2026-11-16', end: '2026-11-16', description: '', status: 'Confirmed', network: 'MainNet', type: 'Network operations', source: 'Canton Foundation', url: 'https://sv-cal.canton.foundation/' }];
    const previousTime = '2026-11-14T12:00:00.000Z';
    state.rows = [{ source: 'Canton Foundation', url: 'https://sv-cal.canton.foundation/', ok: true, checked_at: previousTime, last_success_at: previousTime, events: savedEvents }];
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url.includes('canton.foundation')) throw new Error('Simulated official-source outage');
      return new Response('<script id="__NEXT_DATA__">' + JSON.stringify({ props: { pageProps: { initialData: { data: { upcoming: { entries: [], has_more: false } } } } } }) + '</script>');
    }));

    await runCalendarSync();

    const failed = state.writes.find(row => row['source'] === 'Canton Foundation');
    const healthy = state.writes.find(row => row['source'] === 'Canton Network');
    expect(failed).toMatchObject({ ok: false, events: savedEvents, last_success_at: previousTime, error: 'Official source unavailable or incomplete' });
    expect(Date.parse(String(failed?.['checked_at']))).toBeGreaterThan(Date.parse(previousTime));
    expect(healthy).toMatchObject({ ok: true, events: [], error: null });
    expect(healthy?.['last_success_at']).toBe(healthy?.['checked_at']);
    expect(state.writes).toHaveLength(2);
  });
});
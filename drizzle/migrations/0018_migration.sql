DROP POLICY IF EXISTS "Public read live portfolio" ON public.cip_live_portfolio;
CREATE POLICY "Public read live portfolio" ON public.cip_live_portfolio FOR SELECT TO anon, authenticated USING (id = 'cip-1m' OR length(id) > 0 AND initial_capital > 0);
DROP POLICY IF EXISTS "Registry additions are public" ON public.registry_additions;
CREATE POLICY "Registry additions are public" ON public.registry_additions FOR SELECT TO anon, authenticated USING (length(id) > 0 AND length(name) > 0 AND source IN ('official','cctools'));
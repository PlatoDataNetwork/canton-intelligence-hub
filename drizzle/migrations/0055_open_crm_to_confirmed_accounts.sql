-- The CRM is open to any signed-in, non-anonymous account with a confirmed email (owner's decision, 2026-12-30;
-- replaces the team-only rule in 0052). Signed-out visitors still get nothing.
CREATE OR REPLACE FUNCTION public.is_crm_member()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT auth.uid() IS NOT NULL AND (
    EXISTS (SELECT 1 FROM auth.users u
            WHERE u.id = auth.uid() AND u.email IS NOT NULL AND u.email_confirmed_at IS NOT NULL
              AND NOT coalesce(u.is_anonymous, false))
    OR public.has_role(auth.uid(), 'admin')
    OR EXISTS (SELECT 1 FROM public.crm_team_members t WHERE t.user_id = auth.uid())
  )
$$;
REVOKE EXECUTE ON FUNCTION public.is_crm_member() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.is_crm_member() TO authenticated, service_role;

-- Owner/assignee list: admins, team members and @platodata.io staff, plus the caller. Other sign-ups are never
-- listed. The email's local part is only used as a fallback name for the caller and between staff.
CREATE OR REPLACE FUNCTION public.crm_team()
RETURNS TABLE(user_id uuid, display_name text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  WITH people AS (
    SELECT u.id,
           split_part(u.email::text, '@', 1) AS handle,
           max(t.display_name) FILTER (WHERE btrim(t.display_name) <> '' AND position('@' in t.display_name) = 0) AS name,
           (bool_or(t.id IS NOT NULL)
             OR EXISTS (SELECT 1 FROM public.user_roles r WHERE r.user_id = u.id AND r.role = 'admin')
             OR (u.email_confirmed_at IS NOT NULL AND lower(u.email) LIKE '%@platodata.io')) AS staff
    FROM auth.users u
    LEFT JOIN public.crm_team_members t
      ON t.user_id = u.id OR (u.email_confirmed_at IS NOT NULL AND lower(t.email) = lower(u.email))
    GROUP BY u.id, u.email, u.email_confirmed_at
  )
  SELECT p.id,
         CASE WHEN p.id = auth.uid() OR (SELECT me.staff FROM people me WHERE me.id = auth.uid())
              THEN coalesce(p.name, p.handle) ELSE p.name END
  FROM people p
  WHERE public.is_crm_member() AND (p.staff OR p.id = auth.uid())
  ORDER BY 2
$$;
REVOKE EXECUTE ON FUNCTION public.crm_team() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.crm_team() TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.crm_touch_updated_at() FROM public, anon, authenticated;

-- crm_team_members holds email addresses.
DROP POLICY "CRM members read team" ON public.crm_team_members;
CREATE POLICY "CRM admins read team, members their own row" ON public.crm_team_members FOR SELECT TO authenticated
  USING (
    (select public.is_crm_admin())
    OR user_id = (select auth.uid())
    OR ((select public.is_crm_member()) AND lower(email) = lower((select auth.jwt()->>'email')))
  );

-- New records carry their real author. Only admins may add records with no author or another author, which is
-- what the one-time sandbox import does.
DROP POLICY "CRM members insert" ON public.crm_notes;
CREATE POLICY "CRM members insert" ON public.crm_notes FOR INSERT TO authenticated
  WITH CHECK ((select public.is_crm_member()) AND (author_id = (select auth.uid()) OR (select public.is_crm_admin())));
DROP POLICY "CRM members insert" ON public.crm_activities;
CREATE POLICY "CRM members insert" ON public.crm_activities FOR INSERT TO authenticated
  WITH CHECK ((select public.is_crm_member()) AND (actor_id = (select auth.uid()) OR (select public.is_crm_admin())));
DROP POLICY "CRM members insert" ON public.crm_tasks;
CREATE POLICY "CRM members insert" ON public.crm_tasks FOR INSERT TO authenticated
  WITH CHECK ((select public.is_crm_member()) AND (created_by = (select auth.uid()) OR (select public.is_crm_admin())));
DROP POLICY "CRM members insert" ON public.crm_campaigns;
CREATE POLICY "CRM members insert" ON public.crm_campaigns FOR INSERT TO authenticated
  WITH CHECK ((select public.is_crm_member()) AND (created_by = (select auth.uid()) OR (select public.is_crm_admin())));

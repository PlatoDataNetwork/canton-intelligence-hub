-- CRM schema: team-only (signed-in confirmed @platodata.io users, CRM team members, or admins). No anonymous access.
CREATE TABLE public.crm_team_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  user_id uuid NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL UNIQUE,
  display_name text,
  role text NOT NULL DEFAULT 'member' CHECK (role IN ('member','admin'))
);
CREATE INDEX crm_team_members_user_id_idx ON public.crm_team_members (user_id);
CREATE INDEX crm_team_members_lower_email_idx ON public.crm_team_members (lower(email));

CREATE OR REPLACE FUNCTION public.is_crm_member()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT auth.uid() IS NOT NULL AND (
    public.has_role(auth.uid(), 'admin')
    OR EXISTS (SELECT 1 FROM public.crm_team_members t
               WHERE t.user_id = auth.uid() OR lower(t.email) = lower(auth.jwt()->>'email'))
    OR EXISTS (SELECT 1 FROM auth.users u
               WHERE u.id = auth.uid() AND u.email_confirmed_at IS NOT NULL
                 AND lower(u.email) LIKE '%@platodata.io')
  )
$$;
REVOKE EXECUTE ON FUNCTION public.is_crm_member() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.is_crm_member() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.is_crm_admin()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT auth.uid() IS NOT NULL AND (
    public.has_role(auth.uid(), 'admin')
    OR EXISTS (SELECT 1 FROM public.crm_team_members t
               WHERE t.user_id = auth.uid() AND t.role = 'admin')
  )
$$;
REVOKE EXECUTE ON FUNCTION public.is_crm_admin() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.is_crm_admin() TO authenticated, service_role;

CREATE TABLE public.crm_contacts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  github_login text NOT NULL UNIQUE,
  github_id bigint,
  name text,
  avatar_url text,
  profile_url text NOT NULL,
  company text,
  blog text,
  location text,
  bio text,
  public_email text,
  twitter_username text,
  followers int NOT NULL DEFAULT 0,
  public_repos int NOT NULL DEFAULT 0,
  github_created_at timestamptz,
  roles text[] NOT NULL DEFAULT '{}',
  orgs text[] NOT NULL DEFAULT '{}',
  repos text[] NOT NULL DEFAULT '{}',
  canton_core boolean NOT NULL DEFAULT false,
  contributions int NOT NULL DEFAULT 0,
  repo_count int NOT NULL DEFAULT 0,
  last_activity date,
  contributions_detail jsonb NOT NULL DEFAULT '[]',
  stage text NOT NULL DEFAULT 'new' CHECK (stage IN ('new','contacted','replied','meeting','won','lost')),
  owner_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  tags text[] NOT NULL DEFAULT '{}',
  next_follow_up date,
  last_touched_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now(),
  scope text NOT NULL DEFAULT 'feed' CHECK (scope IN ('canton_core','directory','feed','org'))
);
CREATE INDEX crm_contacts_stage_idx ON public.crm_contacts (stage);
CREATE INDEX crm_contacts_owner_id_idx ON public.crm_contacts (owner_id);
CREATE INDEX crm_contacts_last_activity_idx ON public.crm_contacts (last_activity);
CREATE INDEX crm_contacts_contributions_idx ON public.crm_contacts (contributions);
CREATE INDEX crm_contacts_orgs_gin ON public.crm_contacts USING gin (orgs);
CREATE INDEX crm_contacts_repos_gin ON public.crm_contacts USING gin (repos);
CREATE INDEX crm_contacts_tags_gin ON public.crm_contacts USING gin (tags);
CREATE INDEX crm_contacts_lower_company_idx ON public.crm_contacts (lower(company));
CREATE INDEX crm_contacts_lower_location_idx ON public.crm_contacts (lower(location));
CREATE INDEX crm_contacts_scope_idx ON public.crm_contacts (scope);

CREATE OR REPLACE FUNCTION public.crm_touch_updated_at()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at := now(); RETURN NEW; END $$;
CREATE TRIGGER crm_contacts_updated_at BEFORE UPDATE ON public.crm_contacts
  FOR EACH ROW EXECUTE FUNCTION public.crm_touch_updated_at();

CREATE TABLE public.crm_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  contact_id uuid NOT NULL REFERENCES public.crm_contacts(id) ON DELETE CASCADE,
  author_id uuid DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE SET NULL,
  body text NOT NULL
);
CREATE INDEX crm_notes_contact_id_idx ON public.crm_notes (contact_id);
CREATE INDEX crm_notes_author_id_idx ON public.crm_notes (author_id);

CREATE TABLE public.crm_activities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  contact_id uuid NOT NULL REFERENCES public.crm_contacts(id) ON DELETE CASCADE,
  actor_id uuid DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE SET NULL,
  kind text NOT NULL CHECK (kind IN ('call','message','email','github','x_dm','meeting','stage_change','note')),
  summary text,
  occurred_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX crm_activities_contact_occurred_idx ON public.crm_activities (contact_id, occurred_at DESC);
CREATE INDEX crm_activities_actor_id_idx ON public.crm_activities (actor_id);

CREATE TABLE public.crm_tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  contact_id uuid NOT NULL REFERENCES public.crm_contacts(id) ON DELETE CASCADE,
  title text NOT NULL,
  due_date date,
  assignee_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  done boolean NOT NULL DEFAULT false,
  done_at timestamptz,
  created_by uuid DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE SET NULL
);
CREATE INDEX crm_tasks_done_due_idx ON public.crm_tasks (done, due_date);
CREATE INDEX crm_tasks_contact_id_idx ON public.crm_tasks (contact_id);
CREATE INDEX crm_tasks_assignee_id_idx ON public.crm_tasks (assignee_id);
CREATE INDEX crm_tasks_created_by_idx ON public.crm_tasks (created_by);

CREATE TABLE public.crm_campaigns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  name text NOT NULL,
  description text,
  channel text,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','active','done')),
  created_by uuid DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE SET NULL
);
CREATE INDEX crm_campaigns_created_by_idx ON public.crm_campaigns (created_by);

CREATE TABLE public.crm_campaign_members (
  campaign_id uuid REFERENCES public.crm_campaigns(id) ON DELETE CASCADE,
  contact_id uuid REFERENCES public.crm_contacts(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued','sent','replied','skipped')),
  added_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (campaign_id, contact_id)
);
CREATE INDEX crm_campaign_members_contact_id_idx ON public.crm_campaign_members (contact_id);

REVOKE ALL ON public.crm_team_members, public.crm_contacts, public.crm_notes, public.crm_activities,
  public.crm_tasks, public.crm_campaigns, public.crm_campaign_members FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.crm_team_members, public.crm_contacts, public.crm_notes,
  public.crm_activities, public.crm_tasks, public.crm_campaigns, public.crm_campaign_members TO authenticated;
GRANT ALL ON public.crm_team_members, public.crm_contacts, public.crm_notes, public.crm_activities,
  public.crm_tasks, public.crm_campaigns, public.crm_campaign_members TO service_role;

ALTER TABLE public.crm_team_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.crm_contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.crm_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.crm_activities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.crm_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.crm_campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.crm_campaign_members ENABLE ROW LEVEL SECURITY;

CREATE POLICY "CRM members read team" ON public.crm_team_members FOR SELECT TO authenticated USING ((select public.is_crm_member()));
CREATE POLICY "CRM admins add team" ON public.crm_team_members FOR INSERT TO authenticated WITH CHECK ((select public.is_crm_admin()));
CREATE POLICY "CRM admins edit team" ON public.crm_team_members FOR UPDATE TO authenticated USING ((select public.is_crm_admin())) WITH CHECK ((select public.is_crm_admin()));
CREATE POLICY "CRM admins remove team" ON public.crm_team_members FOR DELETE TO authenticated USING ((select public.is_crm_admin()));

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['crm_contacts','crm_notes','crm_activities','crm_tasks','crm_campaigns','crm_campaign_members'] LOOP
    EXECUTE format('CREATE POLICY "CRM members read" ON public.%I FOR SELECT TO authenticated USING ((select public.is_crm_member()))', t);
    EXECUTE format('CREATE POLICY "CRM members insert" ON public.%I FOR INSERT TO authenticated WITH CHECK ((select public.is_crm_member()))', t);
    EXECUTE format('CREATE POLICY "CRM members update" ON public.%I FOR UPDATE TO authenticated USING ((select public.is_crm_member())) WITH CHECK ((select public.is_crm_member()))', t);
    EXECUTE format('CREATE POLICY "CRM members delete" ON public.%I FOR DELETE TO authenticated USING ((select public.is_crm_member()))', t);
  END LOOP;
END $$;

CREATE OR REPLACE FUNCTION public.crm_team()
RETURNS TABLE(user_id uuid, display_name text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT u.id, coalesce(nullif(max(t.display_name), ''), split_part(u.email::text, '@', 1))
  FROM auth.users u
  LEFT JOIN public.crm_team_members t ON t.user_id = u.id OR lower(t.email) = lower(u.email)
  WHERE public.is_crm_member()
    AND (public.has_role(u.id, 'admin')
         OR t.id IS NOT NULL
         OR (u.email_confirmed_at IS NOT NULL AND lower(u.email) LIKE '%@platodata.io'))
  GROUP BY u.id, u.email
  ORDER BY 2
$$;
REVOKE EXECUTE ON FUNCTION public.crm_team() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.crm_team() TO authenticated, service_role;
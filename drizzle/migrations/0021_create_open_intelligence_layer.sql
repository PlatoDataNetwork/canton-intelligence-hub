-- Core identity
CREATE TABLE public.projects (
  project_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  category text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'active',
  website_url text,
  github_org text,
  twitter_handle text,
  founded_date date,
  last_updated timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.projects TO anon, authenticated;
GRANT ALL ON public.projects TO service_role;
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Projects are public" ON public.projects FOR SELECT TO anon, authenticated USING (true);

CREATE TABLE public.companies (
  company_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  sector text NOT NULL DEFAULT '',
  headquarters text NOT NULL DEFAULT '',
  website_url text,
  socials jsonb NOT NULL DEFAULT '{}'::jsonb
);
GRANT SELECT ON public.companies TO anon, authenticated;
GRANT ALL ON public.companies TO service_role;
ALTER TABLE public.companies ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Companies are public" ON public.companies FOR SELECT TO anon, authenticated USING (true);

CREATE TABLE public.repositories (
  repo_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(project_id) ON DELETE CASCADE,
  repo_url text NOT NULL UNIQUE,
  language text NOT NULL DEFAULT '',
  stars integer NOT NULL DEFAULT 0,
  forks integer NOT NULL DEFAULT 0,
  open_issues integer NOT NULL DEFAULT 0,
  last_commit_at timestamptz,
  contributor_count integer NOT NULL DEFAULT 0
);
GRANT SELECT ON public.repositories TO anon, authenticated;
GRANT ALL ON public.repositories TO service_role;
ALTER TABLE public.repositories ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Repositories are public" ON public.repositories FOR SELECT TO anon, authenticated USING (true);

-- Intelligence layer
CREATE TABLE public.sources (
  source_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  source_type text NOT NULL DEFAULT 'web',
  base_url text NOT NULL DEFAULT '',
  reliability_score numeric NOT NULL DEFAULT 0.5,
  last_fetched_at timestamptz
);
GRANT SELECT ON public.sources TO anon, authenticated;
GRANT ALL ON public.sources TO service_role;
ALTER TABLE public.sources ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Sources are public" ON public.sources FOR SELECT TO anon, authenticated USING (true);

CREATE TABLE public.signals (
  signal_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid REFERENCES public.projects(project_id) ON DELETE SET NULL,
  company_id uuid REFERENCES public.companies(company_id) ON DELETE SET NULL,
  source_id uuid REFERENCES public.sources(source_id) ON DELETE SET NULL,
  title text NOT NULL,
  body text NOT NULL DEFAULT '',
  signal_type text NOT NULL DEFAULT 'web',
  heat_score numeric NOT NULL DEFAULT 0,
  published_at timestamptz,
  ingested_at timestamptz NOT NULL DEFAULT now(),
  url text NOT NULL UNIQUE
);
CREATE INDEX signals_published_at_idx ON public.signals (published_at DESC NULLS LAST);
CREATE INDEX signals_signal_type_idx ON public.signals (signal_type);
CREATE INDEX signals_project_id_idx ON public.signals (project_id);
GRANT SELECT ON public.signals TO anon, authenticated;
GRANT ALL ON public.signals TO service_role;
ALTER TABLE public.signals ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Signals are public" ON public.signals FOR SELECT TO anon, authenticated USING (true);

CREATE TABLE public.research (
  research_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  title text NOT NULL,
  body text NOT NULL DEFAULT '',
  author text NOT NULL DEFAULT '',
  published_at timestamptz,
  tags text[] NOT NULL DEFAULT '{}'
);
GRANT SELECT ON public.research TO anon, authenticated;
GRANT ALL ON public.research TO service_role;
ALTER TABLE public.research ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Research is public" ON public.research FOR SELECT TO anon, authenticated USING (true);

CREATE TABLE public.whitepapers (
  paper_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid REFERENCES public.projects(project_id) ON DELETE SET NULL,
  title text NOT NULL,
  file_url text NOT NULL DEFAULT '',
  abstract text NOT NULL DEFAULT '',
  published_at timestamptz
);
GRANT SELECT ON public.whitepapers TO anon, authenticated;
GRANT ALL ON public.whitepapers TO service_role;
ALTER TABLE public.whitepapers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Whitepapers are public" ON public.whitepapers FOR SELECT TO anon, authenticated USING (true);

CREATE TABLE public.calendar_events (
  event_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  start_date timestamptz NOT NULL,
  end_date timestamptz,
  location text NOT NULL DEFAULT '',
  event_url text NOT NULL DEFAULT '',
  source text NOT NULL DEFAULT ''
);
GRANT SELECT ON public.calendar_events TO anon, authenticated;
GRANT ALL ON public.calendar_events TO service_role;
ALTER TABLE public.calendar_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Calendar events are public" ON public.calendar_events FOR SELECT TO anon, authenticated USING (true);

-- Agent layer
CREATE TABLE public.agents (
  agent_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  description text NOT NULL DEFAULT '',
  system_prompt text NOT NULL DEFAULT '',
  tools jsonb NOT NULL DEFAULT '[]'::jsonb,
  model text NOT NULL DEFAULT '',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.agents TO anon, authenticated;
GRANT ALL ON public.agents TO service_role;
ALTER TABLE public.agents ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Active agents are public" ON public.agents FOR SELECT TO anon, authenticated USING (is_active);

CREATE TABLE public.agent_runs (
  run_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_id uuid REFERENCES public.agents(agent_id) ON DELETE SET NULL,
  trigger_type text NOT NULL DEFAULT 'manual',
  input text NOT NULL DEFAULT '',
  output text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'started',
  started_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  tokens_used integer NOT NULL DEFAULT 0,
  cost numeric NOT NULL DEFAULT 0
);
GRANT ALL ON public.agent_runs TO service_role;
ALTER TABLE public.agent_runs ENABLE ROW LEVEL SECURITY;

CREATE TABLE public.agent_memory (
  memory_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_id uuid NOT NULL REFERENCES public.agents(agent_id) ON DELETE CASCADE,
  key text NOT NULL,
  value jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (agent_id, key)
);
GRANT ALL ON public.agent_memory TO service_role;
ALTER TABLE public.agent_memory ENABLE ROW LEVEL SECURITY;

-- Conversation layer (public chat: conversation ids are unguessable share links)
CREATE TABLE public.conversations (
  conversation_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid,
  agent_id uuid REFERENCES public.agents(agent_id) ON DELETE SET NULL,
  started_at timestamptz NOT NULL DEFAULT now(),
  ended_at timestamptz,
  title text NOT NULL DEFAULT ''
);
GRANT SELECT, INSERT, UPDATE ON public.conversations TO anon, authenticated;
GRANT ALL ON public.conversations TO service_role;
ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Conversations are readable by link" ON public.conversations FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Anyone can start a conversation" ON public.conversations FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "Conversation can be updated by link" ON public.conversations FOR UPDATE TO anon, authenticated USING (true);

CREATE TABLE public.messages (
  message_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL REFERENCES public.conversations(conversation_id) ON DELETE CASCADE,
  role text NOT NULL,
  content text NOT NULL DEFAULT '',
  tool_calls jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX messages_conversation_idx ON public.messages (conversation_id, created_at);
GRANT SELECT, INSERT ON public.messages TO anon, authenticated;
GRANT ALL ON public.messages TO service_role;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Messages are readable by link" ON public.messages FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Anyone can append a message" ON public.messages FOR INSERT TO anon, authenticated WITH CHECK (true);

CREATE TABLE public.message_sources (
  message_id uuid NOT NULL REFERENCES public.messages(message_id) ON DELETE CASCADE,
  source_id uuid REFERENCES public.sources(source_id) ON DELETE SET NULL,
  project_id uuid REFERENCES public.projects(project_id) ON DELETE SET NULL,
  PRIMARY KEY (message_id, source_id, project_id)
);
GRANT SELECT, INSERT ON public.message_sources TO anon, authenticated;
GRANT ALL ON public.message_sources TO service_role;
ALTER TABLE public.message_sources ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Message sources are readable by link" ON public.message_sources FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Anyone can append message sources" ON public.message_sources FOR INSERT TO anon, authenticated WITH CHECK (true);

-- Shared tags
CREATE TABLE public.tags (
  tag_id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE
);
GRANT SELECT ON public.tags TO anon, authenticated;
GRANT ALL ON public.tags TO service_role;
ALTER TABLE public.tags ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Tags are public" ON public.tags FOR SELECT TO anon, authenticated USING (true);

CREATE TABLE public.signal_tags (
  signal_id uuid NOT NULL REFERENCES public.signals(signal_id) ON DELETE CASCADE,
  tag_id uuid NOT NULL REFERENCES public.tags(tag_id) ON DELETE CASCADE,
  PRIMARY KEY (signal_id, tag_id)
);
GRANT SELECT ON public.signal_tags TO anon, authenticated;
GRANT ALL ON public.signal_tags TO service_role;
ALTER TABLE public.signal_tags ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Signal tags are public" ON public.signal_tags FOR SELECT TO anon, authenticated USING (true);

CREATE TABLE public.research_tags (
  research_id uuid NOT NULL REFERENCES public.research(research_id) ON DELETE CASCADE,
  tag_id uuid NOT NULL REFERENCES public.tags(tag_id) ON DELETE CASCADE,
  PRIMARY KEY (research_id, tag_id)
);
GRANT SELECT ON public.research_tags TO anon, authenticated;
GRANT ALL ON public.research_tags TO service_role;
ALTER TABLE public.research_tags ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Research tags are public" ON public.research_tags FOR SELECT TO anon, authenticated USING (true);

CREATE TABLE public.message_tags (
  message_id uuid NOT NULL REFERENCES public.messages(message_id) ON DELETE CASCADE,
  tag_id uuid NOT NULL REFERENCES public.tags(tag_id) ON DELETE CASCADE,
  PRIMARY KEY (message_id, tag_id)
);
GRANT SELECT ON public.message_tags TO anon, authenticated;
GRANT ALL ON public.message_tags TO service_role;
ALTER TABLE public.message_tags ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Message tags are public" ON public.message_tags FOR SELECT TO anon, authenticated USING (true);

-- Backfill: sources and signals from the existing signal feed
INSERT INTO public.sources (name, source_type, base_url, last_fetched_at)
SELECT host, 'web', 'https://' || host, MAX(fetched_at)
FROM public.feed_items
WHERE host <> ''
GROUP BY host;

INSERT INTO public.signals (source_id, title, body, signal_type, heat_score, published_at, ingested_at, url)
SELECT s.source_id, f.title, f.description, f.source_type, 0, f.published_at, f.fetched_at, f.url
FROM public.feed_items f
JOIN public.sources s ON s.name = f.host
ON CONFLICT (url) DO NOTHING;

-- Register the existing analyst
INSERT INTO public.agents (name, description, tools, model, is_active)
VALUES (
  'Canton Analyst',
  'Conversational analyst for the Canton Network: answers from the project registry, GitHub activity, white papers and the live web with cited sources.',
  '["registry_search","github_activity","web_search"]'::jsonb,
  'openai/gpt-6-astra',
  true
);
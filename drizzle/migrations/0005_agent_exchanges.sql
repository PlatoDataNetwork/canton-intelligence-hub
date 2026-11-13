CREATE TABLE public.agent_exchanges (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), created_at timestamptz NOT NULL DEFAULT now(), question text NOT NULL, answer text NOT NULL DEFAULT '', sources jsonb NOT NULL DEFAULT '[]'::jsonb, outcome text NOT NULL DEFAULT 'answered');
GRANT ALL ON public.agent_exchanges TO service_role;
ALTER TABLE public.agent_exchanges ENABLE ROW LEVEL SECURITY;
CREATE OR REPLACE FUNCTION public.log_agent_exchange(p_question text, p_answer text, p_sources jsonb, p_outcome text) RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  INSERT INTO public.agent_exchanges(question, answer, sources, outcome)
  VALUES (left(p_question, 2000), left(coalesce(p_answer,''), 40000), coalesce(p_sources,'[]'::jsonb), left(coalesce(p_outcome,'answered'), 20));
$$;
REVOKE ALL ON FUNCTION public.log_agent_exchange(text,text,jsonb,text) FROM public;
GRANT EXECUTE ON FUNCTION public.log_agent_exchange(text,text,jsonb,text) TO anon, authenticated, service_role;
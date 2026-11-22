CREATE TABLE public.reward_submissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_name text NOT NULL CHECK (char_length(project_name) BETWEEN 1 AND 120),
  project_website text NOT NULL CHECK (char_length(project_website) <= 300),
  program_name text NOT NULL CHECK (char_length(program_name) BETWEEN 1 AND 160),
  description text NOT NULL CHECK (char_length(description) BETWEEN 1 AND 2000),
  reward_details text CHECK (char_length(reward_details) <= 500),
  start_date date,
  end_date date,
  participation_url text NOT NULL CHECK (char_length(participation_url) <= 300),
  contact_email text NOT NULL CHECK (char_length(contact_email) <= 200),
  status text NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT INSERT ON public.reward_submissions TO anon, authenticated;
GRANT ALL ON public.reward_submissions TO service_role;
ALTER TABLE public.reward_submissions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can submit a program for review" ON public.reward_submissions
  FOR INSERT TO anon, authenticated WITH CHECK (status = 'pending');
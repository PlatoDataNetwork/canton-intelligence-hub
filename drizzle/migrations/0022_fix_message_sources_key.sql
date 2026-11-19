ALTER TABLE public.message_sources DROP CONSTRAINT message_sources_pkey;
ALTER TABLE public.message_sources ADD COLUMN message_source_id uuid NOT NULL DEFAULT gen_random_uuid();
ALTER TABLE public.message_sources ADD PRIMARY KEY (message_source_id);
CREATE INDEX message_sources_message_idx ON public.message_sources (message_id);
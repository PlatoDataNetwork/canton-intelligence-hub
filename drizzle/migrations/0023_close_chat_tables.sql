DROP POLICY IF EXISTS "Conversation can be updated by link" ON public.conversations;
DROP POLICY IF EXISTS "Anyone can start a conversation" ON public.conversations;
DROP POLICY IF EXISTS "Conversations are readable by link" ON public.conversations;
DROP POLICY IF EXISTS "Anyone can append a message" ON public.messages;
DROP POLICY IF EXISTS "Messages are readable by link" ON public.messages;
DROP POLICY IF EXISTS "Anyone can append message sources" ON public.message_sources;
DROP POLICY IF EXISTS "Message sources are readable by link" ON public.message_sources;
REVOKE ALL ON public.conversations, public.messages, public.message_sources FROM anon, authenticated;
GRANT ALL ON public.conversations, public.messages, public.message_sources TO service_role;
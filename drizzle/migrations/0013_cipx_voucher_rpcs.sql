CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;
CREATE TABLE public.cipx_voucher_key (id int PRIMARY KEY DEFAULT 1, secret text NOT NULL);
REVOKE ALL ON public.cipx_voucher_key FROM anon, authenticated;
ALTER TABLE public.cipx_voucher_key ENABLE ROW LEVEL SECURITY;
INSERT INTO public.cipx_voucher_key (secret) VALUES (encode(extensions.gen_random_bytes(32), 'hex'));

CREATE OR REPLACE FUNCTION public.open_cipx_voucher(_project_id text)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = public, extensions AS $$
DECLARE c uuid := gen_random_uuid(); a int; e bigint; s text;
BEGIN
  IF _project_id IS NULL OR length(_project_id) NOT BETWEEN 1 AND 120 THEN RAISE EXCEPTION 'Invalid project'; END IF;
  a := least(500, greatest(5, (round((5 + 495 * power(random(), 3)) / 5) * 5)::int));
  e := (extract(epoch FROM now()) * 1000)::bigint + 7 * 86400000;
  SELECT encode(hmac(c::text || '|' || _project_id || '|' || a || '|' || e, k.secret, 'sha256'), 'hex') INTO s FROM cipx_voucher_key k WHERE id = 1;
  RETURN jsonb_build_object('code', c, 'projectId', _project_id, 'amount', a, 'exp', e, 'sig', s);
END $$;

CREATE OR REPLACE FUNCTION public.claim_cipx_voucher(_code uuid, _project_id text, _amount int, _exp bigint, _sig text, _display_name text, _wallet text)
RETURNS int LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = public, extensions AS $$
DECLARE s text; em text;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Please sign in first.'; END IF;
  IF _exp < (extract(epoch FROM now()) * 1000)::bigint THEN RAISE EXCEPTION 'This voucher has expired. Open a new orb.'; END IF;
  SELECT encode(hmac(_code::text || '|' || _project_id || '|' || _amount || '|' || _exp, k.secret, 'sha256'), 'hex') INTO s FROM cipx_voucher_key k WHERE id = 1;
  IF s IS DISTINCT FROM _sig THEN RAISE EXCEPTION 'This voucher could not be verified.'; END IF;
  IF _wallet IS NULL OR _wallet !~ '^[A-Za-z0-9:_.-]{6,200}$' THEN RAISE EXCEPTION 'Enter a valid wallet or Canton party ID.'; END IF;
  IF length(coalesce(_display_name, '')) > 60 THEN RAISE EXCEPTION 'Display name is too long.'; END IF;
  SELECT email INTO em FROM auth.users WHERE id = auth.uid();
  BEGIN
    INSERT INTO cipx_voucher_claims (user_id, code, project_id, amount_usd, display_name, email, wallet_address, consent_at)
    VALUES (auth.uid(), _code::text, _project_id, _amount, nullif(trim(_display_name), ''), em, _wallet, now());
  EXCEPTION WHEN unique_violation THEN RAISE EXCEPTION 'This voucher was already claimed.';
  END;
  RETURN _amount;
END $$;

REVOKE ALL ON FUNCTION public.open_cipx_voucher(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.claim_cipx_voucher(uuid, text, int, bigint, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.open_cipx_voucher(text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_cipx_voucher(uuid, text, int, bigint, text, text, text) TO authenticated;
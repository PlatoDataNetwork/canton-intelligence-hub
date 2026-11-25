CREATE TABLE public.market_metric_buckets (
  bucket timestamptz NOT NULL,
  metric text NOT NULL CHECK (metric IN ('index_refresh_attempt','index_refresh_success','index_refresh_failure','index_fallback_served','index_stale_fallback','index_response_failure','market_asset_rejected')),
  reason text NOT NULL CHECK (reason IN ('none','provider_error','build_error','last_live','daily_archive','settled_cache','unknown_age','invalid_identifier','not_allowed','unsupported_kind')),
  count bigint NOT NULL DEFAULT 0,
  value_sum double precision NOT NULL DEFAULT 0,
  value_max double precision NOT NULL DEFAULT 0,
  last_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (bucket,metric,reason)
);
GRANT ALL ON public.market_metric_buckets TO service_role;
REVOKE ALL ON public.market_metric_buckets FROM anon, authenticated;
ALTER TABLE public.market_metric_buckets ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.market_monitor_alerts (
  rule text PRIMARY KEY CHECK (rule IN ('index_refresh_failure','index_stale_fallback','market_asset_rejected')),
  severity text NOT NULL CHECK (severity IN ('warning','critical')),
  active boolean NOT NULL DEFAULT true,
  observed_count bigint NOT NULL DEFAULT 0,
  observed_value double precision NOT NULL DEFAULT 0,
  first_opened_at timestamptz NOT NULL DEFAULT now(),
  observed_at timestamptz NOT NULL DEFAULT now(),
  last_notified_at timestamptz NOT NULL DEFAULT now(),
  notification_count bigint NOT NULL DEFAULT 1,
  resolved_at timestamptz
);
GRANT ALL ON public.market_monitor_alerts TO service_role;
REVOKE ALL ON public.market_monitor_alerts FROM anon, authenticated;
ALTER TABLE public.market_monitor_alerts ENABLE ROW LEVEL SECURITY;
CREATE OR REPLACE FUNCTION public.record_market_metrics(_events jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $fn$
DECLARE e jsonb; m text; r text; v double precision; rule_name text; n bigint; age double precision; severity_name text; prev public.market_monitor_alerts; notifications jsonb := '[]'::jsonb; has_fresh boolean; has_stale boolean;
BEGIN
 IF jsonb_typeof(_events) <> 'array' OR jsonb_array_length(_events)>8 THEN RAISE EXCEPTION 'Invalid metric batch'; END IF;
 FOR e IN SELECT value FROM jsonb_array_elements(_events) LOOP
  m := e->>'metric'; r := coalesce(e->>'reason','none'); v := coalesce((e->>'value')::double precision,0);
  IF v < 0 OR v > 2592000000 OR v = 'NaN'::double precision THEN RAISE EXCEPTION 'Invalid metric value'; END IF;
  INSERT INTO market_metric_buckets(bucket,metric,reason,count,value_sum,value_max,last_at)
  VALUES(date_trunc('minute',now()),m,r,1,v,v,now())
  ON CONFLICT(bucket,metric,reason) DO UPDATE SET count=market_metric_buckets.count+1,value_sum=market_metric_buckets.value_sum+EXCLUDED.value_sum,value_max=greatest(market_metric_buckets.value_max,EXCLUDED.value_max),last_at=now();
 END LOOP;
 has_fresh := EXISTS(SELECT 1 FROM jsonb_array_elements(_events) x WHERE x->>'metric'='index_refresh_success');
 has_stale := EXISTS(SELECT 1 FROM jsonb_array_elements(_events) x WHERE x->>'metric'='index_stale_fallback');
 FOREACH rule_name IN ARRAY ARRAY['index_refresh_failure','index_stale_fallback','market_asset_rejected'] LOOP
  PERFORM pg_advisory_xact_lock(hashtextextended('market-alert:'||rule_name,0));
  severity_name := NULL; age := 0;
  SELECT coalesce(sum(count),0) INTO n FROM market_metric_buckets WHERE metric=rule_name AND bucket >= date_trunc('minute',now())-interval '4 minutes';
  IF rule_name='index_refresh_failure' THEN severity_name := CASE WHEN n>=10 THEN 'critical' WHEN n>=3 THEN 'warning' END;
  ELSIF rule_name='market_asset_rejected' THEN severity_name := CASE WHEN n>=100 THEN 'critical' WHEN n>=20 THEN 'warning' END;
  ELSE
   IF NOT has_fresh AND NOT has_stale THEN CONTINUE; END IF;
   SELECT coalesce(max((x->>'value')::double precision),0) INTO age FROM jsonb_array_elements(_events) x WHERE x->>'metric'='index_stale_fallback';
   severity_name := CASE WHEN age>=3600000 THEN 'critical' WHEN has_stale THEN 'warning' END;
  END IF;
  SELECT * INTO prev FROM market_monitor_alerts WHERE rule=rule_name FOR UPDATE;
  IF severity_name IS NULL THEN
   UPDATE market_monitor_alerts SET active=false,resolved_at=CASE WHEN active THEN now() ELSE resolved_at END,observed_count=n,observed_value=age,observed_at=now() WHERE rule=rule_name;
  ELSIF NOT FOUND OR NOT prev.active OR (severity_name='critical' AND prev.severity='warning') OR prev.last_notified_at <= now()-interval '15 minutes' THEN
   INSERT INTO market_monitor_alerts(rule,severity,active,observed_count,observed_value,first_opened_at,observed_at,last_notified_at,notification_count,resolved_at)
   VALUES(rule_name,severity_name,true,n,age,now(),now(),now(),1,NULL)
   ON CONFLICT(rule) DO UPDATE SET severity=EXCLUDED.severity,active=true,observed_count=n,observed_value=age,first_opened_at=CASE WHEN market_monitor_alerts.active THEN market_monitor_alerts.first_opened_at ELSE now() END,observed_at=now(),last_notified_at=now(),notification_count=market_monitor_alerts.notification_count+1,resolved_at=NULL;
   notifications := notifications || jsonb_build_array(jsonb_build_object('rule',rule_name,'severity',severity_name,'count',n,'value',age,'at',now()));
  ELSE
   UPDATE market_monitor_alerts SET severity=severity_name,observed_count=n,observed_value=age,observed_at=now() WHERE rule=rule_name;
  END IF;
 END LOOP;
 DELETE FROM market_metric_buckets WHERE (bucket,metric,reason) IN (SELECT bucket,metric,reason FROM market_metric_buckets WHERE bucket<now()-interval '30 days' ORDER BY bucket LIMIT 1000);
 RETURN notifications;
END $fn$;
REVOKE ALL ON FUNCTION public.record_market_metrics(jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.record_market_metrics(jsonb) TO service_role;
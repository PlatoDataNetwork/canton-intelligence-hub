-- Run with psql -v ON_ERROR_STOP=1. Every fixture change is rolled back.
BEGIN;
DELETE FROM public.market_metric_buckets WHERE metric IN ('index_refresh_attempt','index_refresh_success','index_refresh_failure','index_fallback_served','index_stale_fallback','index_response_failure','market_asset_rejected');
DELETE FROM public.market_monitor_alerts WHERE rule IN ('index_refresh_failure','index_stale_fallback','market_asset_rejected');
DO $test$
DECLARE alerts jsonb; i integer;
BEGIN
 FOR i IN 1..2 LOOP
  alerts := public.record_market_metrics('[{"metric":"index_refresh_failure","reason":"provider_error","value":40}]');
  ASSERT jsonb_array_length(alerts)=0, 'Alert before third refresh failure';
 END LOOP;
 alerts := public.record_market_metrics('[{"metric":"index_refresh_failure","reason":"provider_error","value":40}]');
 ASSERT alerts->0->>'severity'='warning', 'Third failure must warn';
 alerts := public.record_market_metrics('[{"metric":"index_refresh_failure","reason":"provider_error","value":40}]');
 ASSERT jsonb_array_length(alerts)=0, 'Repeated warning not suppressed';
 FOR i IN 5..10 LOOP
  alerts := public.record_market_metrics('[{"metric":"index_refresh_failure","reason":"provider_error","value":40}]');
 END LOOP;
 ASSERT alerts->0->>'severity'='critical', 'Tenth failure must escalate immediately';
 UPDATE public.market_monitor_alerts SET last_notified_at=now()-interval '16 minutes' WHERE rule='index_refresh_failure';
 alerts := public.record_market_metrics('[]');
 ASSERT alerts->0->>'severity'='critical', 'Repeat allowed after 15 minutes';
 UPDATE public.market_metric_buckets SET bucket=bucket-interval '10 minutes' WHERE metric='index_refresh_failure';
 PERFORM public.record_market_metrics('[{"metric":"index_refresh_success","reason":"none","value":20}]');
 ASSERT (SELECT NOT active AND resolved_at IS NOT NULL FROM public.market_monitor_alerts WHERE rule='index_refresh_failure'), 'Expired failure window did not recover';

 alerts := public.record_market_metrics('[{"metric":"index_stale_fallback","reason":"last_live","value":300000}]');
 ASSERT alerts->0->>'severity'='warning', 'Five-minute fallback must warn';
 alerts := public.record_market_metrics('[{"metric":"index_stale_fallback","reason":"daily_archive","value":3600000}]');
 ASSERT alerts->0->>'severity'='critical', 'One-hour fallback must escalate';
 PERFORM public.record_market_metrics('[{"metric":"index_refresh_success","reason":"none","value":20}]');
 ASSERT (SELECT NOT active FROM public.market_monitor_alerts WHERE rule='index_stale_fallback'), 'Fresh quotes did not resolve stale alert';
 alerts := public.record_market_metrics('[{"metric":"index_stale_fallback","reason":"unknown_age","value":0}]');
 ASSERT alerts->0->>'severity'='warning', 'Unknown fallback age must warn';
 PERFORM public.record_market_metrics('[{"metric":"index_refresh_success","reason":"none","value":20}]');

 FOR i IN 1..19 LOOP
  alerts := public.record_market_metrics('[{"metric":"market_asset_rejected","reason":"not_allowed","value":0}]');
  ASSERT jsonb_array_length(alerts)=0, 'Rejection alert before twentieth request';
 END LOOP;
 alerts := public.record_market_metrics('[{"metric":"market_asset_rejected","reason":"not_allowed","value":0}]');
 ASSERT alerts->0->>'severity'='warning', 'Twentieth rejection must warn';
 FOR i IN 21..100 LOOP
  alerts := public.record_market_metrics('[{"metric":"market_asset_rejected","reason":"not_allowed","value":0}]');
 END LOOP;
 ASSERT alerts->0->>'severity'='critical', 'Hundredth rejection must escalate';
 ASSERT (SELECT notification_count=2 FROM public.market_monitor_alerts WHERE rule='market_asset_rejected'), 'Alert notifications not deduplicated';
 ASSERT (SELECT sum(count)=100 FROM public.market_metric_buckets WHERE metric='market_asset_rejected'), 'Lost aggregate updates';
 ASSERT NOT has_table_privilege('anon','public.market_metric_buckets','SELECT'), 'Public metric read allowed';
 ASSERT NOT has_table_privilege('authenticated','public.market_monitor_alerts','SELECT'), 'Visitor alert read allowed';
 ASSERT NOT has_function_privilege('anon','public.record_market_metrics(jsonb)','EXECUTE'), 'Public metric writer allowed';
 ASSERT NOT has_function_privilege('authenticated','public.record_market_metrics(jsonb)','EXECUTE'), 'Signed-in metric writer allowed';
END $test$;
ROLLBACK;
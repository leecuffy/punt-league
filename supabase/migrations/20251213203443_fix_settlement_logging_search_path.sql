/*
  # Fix Settlement Logging with Empty Search Path

  1. Changes
    - Update trigger functions to use fully qualified table names
    - This allows logging to work properly with empty search_path
    
  2. Security
    - Maintains security by keeping empty search_path
    - Uses explicit schema qualification for all table references
*/

-- Fix trigger_settlement_job function to use qualified table names
CREATE OR REPLACE FUNCTION public.trigger_settlement_job()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
edge_function_url text;
service_role_key text;
request_id bigint;
response_status integer;
response_body text;
response_error text;
start_time timestamptz;
end_time timestamptz;
execution_ms integer;
BEGIN
start_time := clock_timestamp();

edge_function_url := 'https://jowubtaojpoycaqjadkx.supabase.co/functions/v1/settle-all-bets';
service_role_key := 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Impvd3VidGFvanBveWNhcWphZGt4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3MzM0MTIxMjIsImV4cCI6MjA0ODk4ODEyMn0.xj3h0WeD0TExAsVpNc3WACzPQb9qjpZeUl3I8QPl9FU';

SELECT net.http_post(
  url := edge_function_url,
  headers := jsonb_build_object(
    'Content-Type', 'application/json',
    'Authorization', 'Bearer ' || service_role_key
  ),
  body := '{}'::jsonb,
  timeout_milliseconds := 60000
) INTO request_id;

PERFORM pg_sleep(5);

SELECT 
  status_code,
  content::text,
  error_msg
INTO 
  response_status,
  response_body,
  response_error
FROM net._http_response
WHERE id = request_id;

end_time := clock_timestamp();
execution_ms := EXTRACT(MILLISECONDS FROM (end_time - start_time))::integer;

IF response_status IS NOT NULL AND response_status >= 200 AND response_status < 300 THEN
  INSERT INTO public.settlement_job_logs (
    job_name,
    status,
    http_status_code,
    execution_time_ms,
    total_bets_settled,
    racing_bets_settled,
    soccer_bets_settled,
    accumulator_bets_settled
  ) VALUES (
    'auto_settle_bets_24_7',
    'success',
    response_status,
    execution_ms,
    COALESCE((response_body::jsonb->'summary'->>'totalBetsSettled')::integer, 0),
    COALESCE((response_body::jsonb->'summary'->>'racingBets')::integer, 0),
    COALESCE((response_body::jsonb->'summary'->>'soccerBets')::integer, 0),
    COALESCE((response_body::jsonb->'summary'->>'accumulatorBets')::integer, 0)
  );
ELSE
  INSERT INTO public.settlement_job_logs (
    job_name,
    status,
    http_status_code,
    error_message,
    execution_time_ms
  ) VALUES (
    'auto_settle_bets_24_7',
    'error',
    COALESCE(response_status, 0),
    COALESCE(response_error, response_body, 'No response'),
    execution_ms
  );
END IF;

EXCEPTION WHEN OTHERS THEN
  INSERT INTO public.settlement_job_logs (
    job_name,
    status,
    error_message,
    execution_time_ms
  ) VALUES (
    'auto_settle_bets_24_7',
    'error',
    SQLERRM,
    EXTRACT(MILLISECONDS FROM (clock_timestamp() - start_time))::integer
  );
END;
$function$;

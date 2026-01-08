/*
  # Fix Settlement Trigger to Include Soccer
  
  1. Problem
    - The 24/7 settlement trigger only calls racing and accumulator settlement
    - Missing call to auto-settle-soccer edge function
    - This is why soccer bets never get settled automatically
    
  2. Changes
    - Add call to auto-settle-soccer function
    - This will settle all finished soccer matches
    
  3. Impact
    - Soccer bets will now settle automatically every 2 minutes
    - Accumulators with soccer legs will complete properly
*/

CREATE OR REPLACE FUNCTION public.trigger_settlement_job_24_7()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_request_id bigint;
  v_supabase_url text := 'https://jowubtaojpoycaqjadkx.supabase.co';
  v_service_key text := 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Impvd3VidGFvanBveWNhcWphZGt4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3MzM0MTIxMjIsImV4cCI6MjA0ODk4ODEyMn0.xj3h0WeD0TExAsVpNc3WACzPQb9qjpZeUl3I8QPl9FU';
  v_start_time timestamptz;
  v_execution_ms integer;
BEGIN
  v_start_time := clock_timestamp();

  -- Call auto-settle-soccer for soccer bets (THIS WAS MISSING!)
  SELECT net.http_post(
    url := v_supabase_url || '/functions/v1/auto-settle-soccer',
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' || v_service_key,
      'Content-Type', 'application/json'
    ),
    body := '{}'::jsonb
  ) INTO v_request_id;

  -- Call auto-settle-races for racing bets
  SELECT net.http_post(
    url := v_supabase_url || '/functions/v1/auto-settle-races',
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' || v_service_key,
      'Content-Type', 'application/json'
    ),
    body := '{}'::jsonb
  ) INTO v_request_id;

  -- Also call settle-accumulator-bets for accumulators
  SELECT net.http_post(
    url := v_supabase_url || '/functions/v1/settle-accumulator-bets',
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' || v_service_key,
      'Content-Type', 'application/json'
    ),
    body := '{}'::jsonb
  ) INTO v_request_id;

  v_execution_ms := EXTRACT(MILLISECONDS FROM (clock_timestamp() - v_start_time))::integer;

  -- Log successful execution
  INSERT INTO public.settlement_job_logs (
    job_name,
    status,
    execution_time_ms,
    executed_at
  ) VALUES (
    'auto_settle_bets_24_7',
    'success',
    v_execution_ms,
    v_start_time
  );

EXCEPTION WHEN OTHERS THEN
  v_execution_ms := EXTRACT(MILLISECONDS FROM (clock_timestamp() - v_start_time))::integer;

  -- Log failure
  INSERT INTO public.settlement_job_logs (
    job_name,
    status,
    error_message,
    execution_time_ms,
    executed_at
  ) VALUES (
    'auto_settle_bets_24_7',
    'error',
    SQLERRM,
    v_execution_ms,
    v_start_time
  );
END;
$function$;

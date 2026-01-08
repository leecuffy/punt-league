/*
  # Fix Settlement Trigger URL

  1. Changes
    - Update `trigger_settlement_job_24_7()` function to use correct Supabase URL
    - Change from: https://jowubtaojpoycaqjadkx.supabase.co
    - Change to: https://fixupnjlcfkdbjehkbjk.supabase.co
    - Update service role key to match correct project

  2. Important
    - This fixes the "Couldn't resolve host name" error
    - Settlement will now actually call the edge functions successfully
    - All 124 stuck fixtures should start getting updated
*/

CREATE OR REPLACE FUNCTION public.trigger_settlement_job_24_7()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_request_id bigint;
  v_supabase_url text := 'https://fixupnjlcfkdbjehkbjk.supabase.co';
  v_service_key text := 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZpeHVwbmpsY2ZrZGJqZWhrYmprIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc2NDg3NjU4MiwiZXhwIjoyMDgwNDUyNTgyfQ.xYIZ5Y7cWS10WDqx2zCh-PB7QTdYIqYtW3gLl4SoCTg';
  v_start_time timestamptz;
  v_execution_ms integer;
BEGIN
  v_start_time := clock_timestamp();

  -- Call auto-settle-soccer for soccer bets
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
$$;

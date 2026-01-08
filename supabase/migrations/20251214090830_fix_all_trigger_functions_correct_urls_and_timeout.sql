/*
  # Fix All Trigger Functions with Correct URLs and Timeout

  1. Changes
    - Update all trigger functions to use correct Supabase URL: https://fixupnjlcfkdbjehkbjk.supabase.co
    - Update all service role keys to match correct project
    - Add 60-second timeout to pg_net calls to allow settlement to complete
    - Fix JWT authentication for functions that require it

  2. Functions Updated
    - trigger_settlement_job_24_7() - Settlement coordinator
    - trigger_racing_sync_job() - Racing data sync
    - trigger_soccer_sync_job() - Soccer fixtures sync (if exists)
    - trigger_soccer_fixtures_sync_job() - Soccer daily sync

  3. Important
    - This fixes the "Couldn't resolve host name" and timeout errors
    - All stuck fixtures should now get updated properly
*/

-- Fix settlement trigger with proper timeout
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
  v_anon_key text := 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZpeHVwbmpsY2ZrZGJqZWhrYmprIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjQ4NzY1ODIsImV4cCI6MjA4MDQ1MjU4Mn0.ItqO7EIqmKqmCqpTL3bqel9lrwFbGo-GXNyhC8aKkQo';
  v_start_time timestamptz;
  v_execution_ms integer;
BEGIN
  v_start_time := clock_timestamp();

  -- Call auto-settle-soccer for soccer bets (60s timeout)
  SELECT net.http_post(
    url := v_supabase_url || '/functions/v1/auto-settle-soccer',
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' || v_service_key,
      'Content-Type', 'application/json'
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 60000
  ) INTO v_request_id;

  -- Call auto-settle-races for racing bets (30s timeout)
  SELECT net.http_post(
    url := v_supabase_url || '/functions/v1/auto-settle-races',
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' || v_service_key,
      'Content-Type', 'application/json'
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 30000
  ) INTO v_request_id;

  -- Call settle-accumulator-bets with anon key (requires JWT verification)
  SELECT net.http_post(
    url := v_supabase_url || '/functions/v1/settle-accumulator-bets',
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' || v_anon_key,
      'Content-Type', 'application/json',
      'apikey', v_anon_key
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 30000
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

-- Fix racing sync trigger
CREATE OR REPLACE FUNCTION public.trigger_racing_sync_job()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_request_id bigint;
  v_log_id uuid;
  v_supabase_url text := 'https://fixupnjlcfkdbjehkbjk.supabase.co';
  v_service_key text := 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZpeHVwbmpsY2ZrZGJqZWhrYmprIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc2NDg3NjU4MiwiZXhwIjoyMDgwNDUyNTgyfQ.xYIZ5Y7cWS10WDqx2zCh-PB7QTdYIqYtW3gLl4SoCTg';
BEGIN
  -- Create log entry
  INSERT INTO public.sync_job_logs (job_type, started_at, status)
  VALUES ('racing_sync', now(), 'running')
  RETURNING id INTO v_log_id;

  -- Call the racing sync edge function with 30s timeout
  SELECT net.http_post(
    url := v_supabase_url || '/functions/v1/sync-racing-data',
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' || v_service_key,
      'Content-Type', 'application/json'
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 30000
  ) INTO v_request_id;

  -- Update log with success
  UPDATE public.sync_job_logs
  SET 
    completed_at = now(),
    status = 'success'
  WHERE id = v_log_id;

EXCEPTION WHEN OTHERS THEN
  -- Log failure
  UPDATE public.sync_job_logs
  SET 
    completed_at = now(),
    status = 'failed',
    error_message = SQLERRM
  WHERE id = v_log_id;
END;
$$;

-- Fix soccer fixtures sync trigger
CREATE OR REPLACE FUNCTION public.trigger_soccer_fixtures_sync_job()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_log_id uuid;
  v_start_time timestamptz;
  v_request_id bigint;
  v_supabase_url text := 'https://fixupnjlcfkdbjehkbjk.supabase.co';
  v_service_key text := 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZpeHVwbmpsY2ZrZGJqZWhrYmprIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc2NDg3NjU4MiwiZXhwIjoyMDgwNDUyNTgyfQ.xYIZ5Y7cWS10WDqx2zCh-PB7QTdYIqYtW3gLl4SoCTg';
BEGIN
  -- Create log entry
  INSERT INTO public.sync_job_logs (job_type, started_at, status)
  VALUES ('soccer_fixtures_sync', now(), 'running')
  RETURNING id INTO v_log_id;

  v_start_time := clock_timestamp();

  -- Call the soccer sync edge function with 60s timeout
  SELECT net.http_post(
    url := v_supabase_url || '/functions/v1/sync-soccer-data',
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' || v_service_key,
      'Content-Type', 'application/json'
    ),
    body := '{"daysAhead": 5}'::jsonb,
    timeout_milliseconds := 60000
  ) INTO v_request_id;

  -- Update log with success
  UPDATE public.sync_job_logs
  SET
    completed_at = now(),
    status = 'success',
    execution_time_ms = EXTRACT(milliseconds FROM clock_timestamp() - v_start_time)::integer
  WHERE id = v_log_id;

EXCEPTION WHEN OTHERS THEN
  -- Log failure
  UPDATE public.sync_job_logs
  SET
    completed_at = now(),
    status = 'failed',
    error_message = SQLERRM,
    execution_time_ms = EXTRACT(milliseconds FROM clock_timestamp() - v_start_time)::integer
  WHERE id = v_log_id;
END;
$$;

-- Also create trigger_soccer_sync_job as alias if it exists in cron
CREATE OR REPLACE FUNCTION public.trigger_soccer_sync_job()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM trigger_soccer_fixtures_sync_job();
END;
$$;

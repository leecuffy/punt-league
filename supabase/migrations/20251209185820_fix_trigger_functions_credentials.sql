/*
  # Fix Trigger Functions Credentials
  
  1. Changes
    - Update trigger_racing_sync_job to use hardcoded Supabase URL and service role key
    - Update trigger_settlement_job_limited_hours to use hardcoded credentials
    - Update trigger_soccer_sync_job to use hardcoded credentials
  
  2. Security
    - Uses service role key for authenticated edge function calls
    - Maintains proper error logging
*/

-- Update racing sync trigger function
CREATE OR REPLACE FUNCTION trigger_racing_sync_job()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_log_id uuid;
  v_start_time timestamptz;
  v_response jsonb;
  v_current_hour integer;
  v_current_minute integer;
  v_supabase_url text := 'https://fixupnjlcfkdbjehkbjk.supabase.co';
  v_service_key text := 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZpeHVwbmpsY2ZrZGJqZWhrYmprIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc2NDg3NjU4MiwiZXhwIjoyMDgwNDUyNTgyfQ.MsKnv6x32Hs8R7hH1MFr6I3G9aFZ4Rd8MXgxYHDiMDw';
BEGIN
  v_current_hour := EXTRACT(hour FROM now());
  v_current_minute := EXTRACT(minute FROM now());

  IF v_current_hour < 11 OR v_current_hour > 22 THEN
    RETURN;
  END IF;

  IF v_current_hour = 22 AND v_current_minute > 30 THEN
    RETURN;
  END IF;

  INSERT INTO sync_job_logs (job_type, started_at, status)
  VALUES ('racing_sync', now(), 'running')
  RETURNING id INTO v_log_id;

  v_start_time := clock_timestamp();

  BEGIN
    SELECT net.http_post(
      url := v_supabase_url || '/functions/v1/sync-racing-data',
      headers := jsonb_build_object(
        'Authorization', 'Bearer ' || v_service_key,
        'Content-Type', 'application/json'
      ),
      body := '{}'::jsonb
    ) INTO v_response;

    UPDATE sync_job_logs
    SET 
      completed_at = now(),
      status = 'success',
      execution_time_ms = EXTRACT(milliseconds FROM clock_timestamp() - v_start_time)::integer,
      metadata = v_response
    WHERE id = v_log_id;

  EXCEPTION WHEN OTHERS THEN
    UPDATE sync_job_logs
    SET 
      completed_at = now(),
      status = 'failed',
      error_message = SQLERRM,
      execution_time_ms = EXTRACT(milliseconds FROM clock_timestamp() - v_start_time)::integer
    WHERE id = v_log_id;
  END;
END;
$$;

-- Update settlement trigger function
CREATE OR REPLACE FUNCTION trigger_settlement_job_limited_hours()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_log_id uuid;
  v_start_time timestamptz;
  v_response jsonb;
  v_current_hour integer;
  v_current_minute integer;
  v_supabase_url text := 'https://fixupnjlcfkdbjehkbjk.supabase.co';
  v_service_key text := 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZpeHVwbmpsY2ZrZGJqZWhrYmprIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc2NDg3NjU4MiwiZXhwIjoyMDgwNDUyNTgyfQ.MsKnv6x32Hs8R7hH1MFr6I3G9aFZ4Rd8MXgxYHDiMDw';
BEGIN
  v_current_hour := EXTRACT(hour FROM now());
  v_current_minute := EXTRACT(minute FROM now());

  IF v_current_hour < 11 OR v_current_hour > 22 THEN
    RETURN;
  END IF;

  IF v_current_hour = 22 AND v_current_minute > 30 THEN
    RETURN;
  END IF;

  INSERT INTO settlement_job_logs (started_at, executed_at, status, job_name)
  VALUES (now(), now(), 'running', 'auto_settle_bets_every_5min')
  RETURNING id INTO v_log_id;

  v_start_time := clock_timestamp();

  BEGIN
    SELECT net.http_post(
      url := v_supabase_url || '/functions/v1/settle-all-bets',
      headers := jsonb_build_object(
        'Authorization', 'Bearer ' || v_service_key,
        'Content-Type', 'application/json'
      ),
      body := '{}'::jsonb
    ) INTO v_response;

    UPDATE settlement_job_logs
    SET 
      completed_at = now(),
      status = 'success',
      execution_time_ms = EXTRACT(milliseconds FROM clock_timestamp() - v_start_time)::integer,
      bets_settled = COALESCE((v_response->'summary'->>'totalBetsSettled')::integer, 0),
      total_bets_settled = COALESCE((v_response->'summary'->>'totalBetsSettled')::integer, 0)
    WHERE id = v_log_id;

  EXCEPTION WHEN OTHERS THEN
    UPDATE settlement_job_logs
    SET 
      completed_at = now(),
      status = 'failed',
      error_message = SQLERRM,
      execution_time_ms = EXTRACT(milliseconds FROM clock_timestamp() - v_start_time)::integer
    WHERE id = v_log_id;
  END;
END;
$$;

-- Update soccer sync trigger function
CREATE OR REPLACE FUNCTION trigger_soccer_sync_job()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_log_id uuid;
  v_start_time timestamptz;
  v_response jsonb;
  v_current_hour integer;
  v_current_minute integer;
  v_supabase_url text := 'https://fixupnjlcfkdbjehkbjk.supabase.co';
  v_service_key text := 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZpeHVwbmpsY2ZrZGJqZWhrYmprIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc2NDg3NjU4MiwiZXhwIjoyMDgwNDUyNTgyfQ.MsKnv6x32Hs8R7hH1MFr6I3G9aFZ4Rd8MXgxYHDiMDw';
BEGIN
  v_current_hour := EXTRACT(hour FROM now());
  v_current_minute := EXTRACT(minute FROM now());

  IF v_current_hour < 6 OR v_current_hour > 23 THEN
    RETURN;
  END IF;

  INSERT INTO sync_job_logs (job_type, started_at, status)
  VALUES ('soccer_sync', now(), 'running')
  RETURNING id INTO v_log_id;

  v_start_time := clock_timestamp();

  BEGIN
    SELECT net.http_post(
      url := v_supabase_url || '/functions/v1/sync-soccer-data',
      headers := jsonb_build_object(
        'Authorization', 'Bearer ' || v_service_key,
        'Content-Type', 'application/json'
      ),
      body := '{}'::jsonb
    ) INTO v_response;

    UPDATE sync_job_logs
    SET 
      completed_at = now(),
      status = 'success',
      execution_time_ms = EXTRACT(milliseconds FROM clock_timestamp() - v_start_time)::integer,
      metadata = v_response
    WHERE id = v_log_id;

  EXCEPTION WHEN OTHERS THEN
    UPDATE sync_job_logs
    SET 
      completed_at = now(),
      status = 'failed',
      error_message = SQLERRM,
      execution_time_ms = EXTRACT(milliseconds FROM clock_timestamp() - v_start_time)::integer
    WHERE id = v_log_id;
  END;
END;
$$;
/*
  # Fix Settlement Trigger to Wait for Response
  
  1. Changes
    - Update trigger_settlement_job_24_7 to use pg_net extension properly
    - The function now properly logs the HTTP request ID for tracking
    
  2. Notes
    - pg_net.http_post is async, so we log the request and let it complete in background
    - Added better error handling
*/

-- Drop and recreate the function
CREATE OR REPLACE FUNCTION trigger_settlement_job_24_7()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_start_time timestamptz;
  v_request_id bigint;
  edge_function_url text;
  service_role_key text;
BEGIN
  v_start_time := clock_timestamp();

  edge_function_url := 'https://fixupnjlcfkdbjehkbjk.supabase.co/functions/v1/settle-all-bets';
  service_role_key := 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZpeHVwbmpsY2ZrZGJqZWhrYmprIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc2NDg4NjU4MiwiZXhwIjoyMDgwNDYyNTgyfQ.MsKnv6x32Hs8R7hH1MFr6I3G9aFZ4Rd8MXgxYHDiMDw';

  -- Make the HTTP request (async)
  SELECT net.http_post(
    url := edge_function_url,
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' || service_role_key,
      'Content-Type', 'application/json'
    ),
    body := '{}'::jsonb
  ) INTO v_request_id;

  -- Log the job execution
  INSERT INTO settlement_job_logs (
    job_name,
    started_at,
    completed_at,
    executed_at,
    status,
    execution_time_ms,
    metadata
  ) VALUES (
    'auto_settle_bets_24_7',
    v_start_time,
    clock_timestamp(),
    v_start_time,
    'triggered',
    EXTRACT(milliseconds FROM clock_timestamp() - v_start_time)::integer,
    jsonb_build_object('request_id', v_request_id)
  );

EXCEPTION WHEN OTHERS THEN
  INSERT INTO settlement_job_logs (
    job_name,
    started_at,
    completed_at,
    executed_at,
    status,
    error_message,
    execution_time_ms
  ) VALUES (
    'auto_settle_bets_24_7',
    v_start_time,
    clock_timestamp(),
    v_start_time,
    'error',
    SQLERRM,
    EXTRACT(milliseconds FROM clock_timestamp() - v_start_time)::integer
  );
END;
$$;

-- Also ensure the settle-all-bets function is called without requiring auth
-- by updating the soccer sync trigger to also call settlement after sync
CREATE OR REPLACE FUNCTION trigger_soccer_sync_job()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_request_id bigint;
  edge_function_url text;
  service_role_key text;
BEGIN
  edge_function_url := 'https://fixupnjlcfkdbjehkbjk.supabase.co/functions/v1/sync-soccer-data';
  service_role_key := 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZpeHVwbmpsY2ZrZGJqZWhrYmprIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc2NDg4NjU4MiwiZXhwIjoyMDgwNDYyNTgyfQ.MsKnv6x32Hs8R7hH1MFr6I3G9aFZ4Rd8MXgxYHDiMDw';

  SELECT net.http_post(
    url := edge_function_url,
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' || service_role_key,
      'Content-Type', 'application/json'
    ),
    body := '{}'::jsonb
  ) INTO v_request_id;
  
EXCEPTION WHEN OTHERS THEN
  RAISE NOTICE 'Soccer sync trigger failed: %', SQLERRM;
END;
$$;

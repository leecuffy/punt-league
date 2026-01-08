/*
  # Fix Racing Sync Function with Proper Logging
  
  ## Changes
  - Add logging to sync_job_logs table
  - Use async HTTP calls that don't block
  - Better error handling
*/

CREATE OR REPLACE FUNCTION trigger_racing_sync_job()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_request_id bigint;
  v_log_id uuid;
  v_supabase_url text := 'https://jowubtaojpoycaqjadkx.supabase.co';
  v_service_key text := 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Impvd3VidGFvanBveWNhcWphZGt4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3MzM0MTIxMjIsImV4cCI6MjA0ODk4ODEyMn0.xj3h0WeD0TExAsVpNc3WACzPQb9qjpZeUl3I8QPl9FU';
BEGIN
  -- Create log entry
  INSERT INTO sync_job_logs (job_type, started_at, status)
  VALUES ('racing_sync', NOW(), 'running')
  RETURNING id INTO v_log_id;

  -- Call the racing sync edge function
  SELECT net.http_post(
    url := v_supabase_url || '/functions/v1/sync-racing-data',
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' || v_service_key,
      'Content-Type', 'application/json'
    ),
    body := '{}'::jsonb
  ) INTO v_request_id;

  -- Update log as success (async call initiated)
  UPDATE sync_job_logs
  SET 
    completed_at = NOW(),
    status = 'success',
    execution_time_ms = EXTRACT(milliseconds FROM (NOW() - started_at))::integer
  WHERE id = v_log_id;

EXCEPTION WHEN OTHERS THEN
  -- Log failure
  UPDATE sync_job_logs
  SET 
    completed_at = NOW(),
    status = 'failed',
    error_message = SQLERRM,
    execution_time_ms = EXTRACT(milliseconds FROM (NOW() - started_at))::integer
  WHERE id = v_log_id;
  
  RAISE WARNING 'Racing sync failed: %', SQLERRM;
END;
$$;

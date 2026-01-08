/*
  # Fix Racing Sync Function to Call Correct Edge Function

  ## Problem
  The `trigger_racing_sync_job()` function is calling the settlement edge function
  instead of the sync-racing-data edge function.

  ## Solution
  Update the function to call the correct sync edge function that fetches new races
  and updates existing race data.
*/

CREATE OR REPLACE FUNCTION trigger_racing_sync_job()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_request_id bigint;
  v_supabase_url text := 'https://jowubtaojpoycaqjadkx.supabase.co';
  v_service_key text := 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Impvd3VidGFvanBveWNhcWphZGt4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3MzM0MTIxMjIsImV4cCI6MjA0ODk4ODEyMn0.xj3h0WeD0TExAsVpNc3WACzPQb9qjpZeUl3I8QPl9FU';
BEGIN
  -- Call the CORRECT racing sync edge function (not settlement!)
  SELECT net.http_post(
    url := v_supabase_url || '/functions/v1/sync-racing-data',
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' || v_service_key,
      'Content-Type', 'application/json'
    ),
    body := '{}'::jsonb
  ) INTO v_request_id;

EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'Racing sync failed: %', SQLERRM;
END;
$$;

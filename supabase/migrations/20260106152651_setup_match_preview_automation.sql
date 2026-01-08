/*
  # Match Preview Automation Setup

  1. Cron Jobs
    - Daily league standings update at midnight
    - Daily team form update at 1am
    - Daily match preview scheduling at 8am
    - Scheduled preview posting every 15 minutes

  2. Purpose
    - Automate match preview workflow
    - Fetch fresh data daily from BetsAPI
    - Post previews at 9am matchday

  3. Notes
    - Times in UTC (adjust for timezone)
    - Manual setup required for cron jobs via Supabase Dashboard
*/

-- Function to view cron job status
CREATE OR REPLACE FUNCTION get_match_preview_cron_status()
RETURNS TABLE (
  jobname text,
  schedule text,
  active boolean
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT 
    jobname::text,
    schedule::text,
    active
  FROM cron.job
  WHERE jobname LIKE '%match%' OR jobname LIKE '%preview%' OR jobname LIKE '%standings%' OR jobname LIKE '%form%'
  ORDER BY jobname;
$$;

-- Helper function to manually trigger standings fetch
CREATE OR REPLACE FUNCTION trigger_standings_fetch()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_result jsonb;
BEGIN
  SELECT
    net.http_post(
      url := current_setting('app.supabase_url') || '/functions/v1/fetch-league-standings',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization', 'Bearer ' || current_setting('app.supabase_service_role_key')
      ),
      body := '{}'::jsonb
    ) INTO v_result;
  
  RETURN v_result;
END;
$$;

-- Helper function to manually trigger team form fetch
CREATE OR REPLACE FUNCTION trigger_team_form_fetch()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_result jsonb;
BEGIN
  SELECT
    net.http_post(
      url := current_setting('app.supabase_url') || '/functions/v1/fetch-team-form',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization', 'Bearer ' || current_setting('app.supabase_service_role_key')
      ),
      body := '{}'::jsonb
    ) INTO v_result;
  
  RETURN v_result;
END;
$$;

-- Helper function to manually trigger preview scheduling
CREATE OR REPLACE FUNCTION trigger_preview_scheduling()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_result jsonb;
BEGIN
  SELECT
    net.http_post(
      url := current_setting('app.supabase_url') || '/functions/v1/schedule-match-previews',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization', 'Bearer ' || current_setting('app.supabase_service_role_key')
      ),
      body := '{}'::jsonb
    ) INTO v_result;
  
  RETURN v_result;
END;
$$;

-- Helper function to manually post scheduled previews
CREATE OR REPLACE FUNCTION trigger_preview_posting()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_result jsonb;
BEGIN
  SELECT
    net.http_post(
      url := current_setting('app.supabase_url') || '/functions/v1/post-scheduled-previews',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'Authorization', 'Bearer ' || current_setting('app.supabase_service_role_key')
      ),
      body := '{}'::jsonb
    ) INTO v_result;
  
  RETURN v_result;
END;
$$;

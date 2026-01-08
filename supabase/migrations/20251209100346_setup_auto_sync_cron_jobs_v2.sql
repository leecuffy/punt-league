/*
  # Setup Auto-Sync Cron Jobs

  ## Summary
  Creates automated cron jobs for racing and soccer data synchronization with optimized schedules.
  Soccer fixtures sync runs once daily, while odds processing runs every 5 minutes during active hours.

  ## Functions Created

  1. `trigger_racing_sync_job()` - Calls racing sync edge function with logging
  2. `trigger_soccer_fixtures_sync_job()` - Calls soccer fixtures sync edge function (daily)
  3. `trigger_odds_queue_processor()` - Processes odds queue every 5 min (active hours)
  4. `trigger_settlement_job_limited_hours()` - Settlement with hour restrictions

  ## Cron Jobs Created

  1. `auto_sync_racing_data_5min` - Racing data sync every 5 min (11:00-22:30)
  2. `auto_sync_soccer_fixtures_daily` - Soccer fixtures sync daily at 6 AM
  3. `auto_process_odds_queue_5min` - Odds queue processor every 5 min (11:00-22:30)
  4. `auto_settle_bets_every_5min` - Bet settlement every 5 min (11:00-22:30)
  5. `detect_failures_every_15min` - Failure detection every 15 min (24/7)
  6. `aggregate_metrics_hourly` - Metrics aggregation hourly (24/7)
  7. `cleanup_old_logs_daily` - Log cleanup daily at 2 AM

  ## Schedule Details

  Soccer Fixtures: Daily at 6 AM (fetches next 5 days of matches)
  Racing Sync: Every 5 minutes (11:00-22:30)
  Odds Processing: Every 5 minutes (11:00-22:30)
  Bet Settlement: Every 5 minutes (11:00-22:30)
  Failure Detection: Every 15 minutes (24/7)
  Metrics Aggregation: Every hour (24/7)
  Log Cleanup: Daily at 2 AM

  ## Important Notes
  - Requires pg_cron and pg_net extensions enabled
  - Service role key must be valid
  - Racing sync, odds processing, and settlement include hour-based filtering (11:00-22:30)
  - Soccer fixtures sync runs daily to save API calls
*/

-- Function to trigger racing data sync with logging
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
BEGIN
  -- Check if we're in active hours (11:00-22:30)
  v_current_hour := EXTRACT(hour FROM now());
  v_current_minute := EXTRACT(minute FROM now());
  
  IF v_current_hour < 11 OR v_current_hour > 22 THEN
    RETURN; -- Outside active hours
  END IF;
  
  IF v_current_hour = 22 AND v_current_minute > 30 THEN
    RETURN; -- After 22:30
  END IF;

  -- Create log entry
  INSERT INTO sync_job_logs (job_type, started_at, status)
  VALUES ('racing_sync', now(), 'running')
  RETURNING id INTO v_log_id;

  v_start_time := clock_timestamp();

  -- Call the racing sync edge function using pg_net
  BEGIN
    v_response := net.http_post(
      url := current_setting('app.settings.supabase_url') || '/functions/v1/sync-racing-data',
      headers := jsonb_build_object(
        'Authorization', 'Bearer ' || current_setting('app.settings.service_role_key'),
        'Content-Type', 'application/json'
      ),
      body := '{}'::jsonb
    );

    -- Update log with success
    UPDATE sync_job_logs
    SET 
      completed_at = now(),
      status = 'success',
      execution_time_ms = EXTRACT(milliseconds FROM clock_timestamp() - v_start_time)::integer,
      metadata = v_response
    WHERE id = v_log_id;

  EXCEPTION WHEN OTHERS THEN
    -- Log failure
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

-- Function to trigger soccer fixtures sync (daily) with logging
CREATE OR REPLACE FUNCTION trigger_soccer_fixtures_sync_job()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_log_id uuid;
  v_start_time timestamptz;
  v_response jsonb;
BEGIN
  -- Create log entry
  INSERT INTO sync_job_logs (job_type, started_at, status)
  VALUES ('soccer_fixtures_sync', now(), 'running')
  RETURNING id INTO v_log_id;

  v_start_time := clock_timestamp();

  -- Call the soccer sync edge function using pg_net
  BEGIN
    v_response := net.http_post(
      url := current_setting('app.settings.supabase_url') || '/functions/v1/sync-soccer-data',
      headers := jsonb_build_object(
        'Authorization', 'Bearer ' || current_setting('app.settings.service_role_key'),
        'Content-Type', 'application/json'
      ),
      body := '{"daysAhead": 5}'::jsonb
    );

    -- Update log with success
    UPDATE sync_job_logs
    SET
      completed_at = now(),
      status = 'success',
      execution_time_ms = EXTRACT(milliseconds FROM clock_timestamp() - v_start_time)::integer,
      metadata = v_response
    WHERE id = v_log_id;

  EXCEPTION WHEN OTHERS THEN
    -- Log failure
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

-- Function to trigger odds queue processor (every 5 minutes) with logging
CREATE OR REPLACE FUNCTION trigger_odds_queue_processor()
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
BEGIN
  -- Check if we're in active hours (11:00-22:30)
  v_current_hour := EXTRACT(hour FROM now());
  v_current_minute := EXTRACT(minute FROM now());

  IF v_current_hour < 11 OR v_current_hour > 22 THEN
    RETURN; -- Outside active hours
  END IF;

  IF v_current_hour = 22 AND v_current_minute > 30 THEN
    RETURN; -- After 22:30
  END IF;

  -- Create log entry
  INSERT INTO sync_job_logs (job_type, started_at, status)
  VALUES ('odds_queue_processor', now(), 'running')
  RETURNING id INTO v_log_id;

  v_start_time := clock_timestamp();

  -- Call the odds queue processor edge function using pg_net
  BEGIN
    v_response := net.http_post(
      url := current_setting('app.settings.supabase_url') || '/functions/v1/process-odds-queue',
      headers := jsonb_build_object(
        'Authorization', 'Bearer ' || current_setting('app.settings.service_role_key'),
        'Content-Type', 'application/json'
      ),
      body := '{}'::jsonb
    );

    -- Update log with success
    UPDATE sync_job_logs
    SET
      completed_at = now(),
      status = 'success',
      execution_time_ms = EXTRACT(milliseconds FROM clock_timestamp() - v_start_time)::integer,
      metadata = v_response
    WHERE id = v_log_id;

  EXCEPTION WHEN OTHERS THEN
    -- Log failure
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

-- Function to trigger settlement with limited hours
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
BEGIN
  -- Check if we're in active hours (11:00-22:30)
  v_current_hour := EXTRACT(hour FROM now());
  v_current_minute := EXTRACT(minute FROM now());
  
  IF v_current_hour < 11 OR v_current_hour > 22 THEN
    RETURN; -- Outside active hours
  END IF;
  
  IF v_current_hour = 22 AND v_current_minute > 30 THEN
    RETURN; -- After 22:30
  END IF;

  -- Create log entry
  INSERT INTO settlement_job_logs (started_at, status)
  VALUES (now(), 'running')
  RETURNING id INTO v_log_id;

  v_start_time := clock_timestamp();

  -- Call the unified settlement edge function
  BEGIN
    v_response := net.http_post(
      url := current_setting('app.settings.supabase_url') || '/functions/v1/settle-all-bets',
      headers := jsonb_build_object(
        'Authorization', 'Bearer ' || current_setting('app.settings.service_role_key'),
        'Content-Type', 'application/json'
      ),
      body := '{}'::jsonb
    );

    -- Parse response to get bet counts
    UPDATE settlement_job_logs
    SET 
      completed_at = now(),
      status = 'success',
      execution_time_ms = EXTRACT(milliseconds FROM clock_timestamp() - v_start_time)::integer,
      bets_settled = COALESCE((v_response->'summary'->>'totalBetsSettled')::integer, 0)
    WHERE id = v_log_id;

  EXCEPTION WHEN OTHERS THEN
    -- Log failure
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

-- Function to setup all cron jobs
CREATE OR REPLACE FUNCTION setup_auto_sync_cron_jobs()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  result jsonb;
  cron_available boolean;
  pg_net_available boolean;
BEGIN
  -- Check if required extensions are enabled
  SELECT EXISTS (
    SELECT 1 FROM pg_extension WHERE extname = 'pg_cron'
  ) INTO cron_available;
  
  SELECT EXISTS (
    SELECT 1 FROM pg_extension WHERE extname = 'pg_net'
  ) INTO pg_net_available;
  
  IF NOT cron_available OR NOT pg_net_available THEN
    result := jsonb_build_object(
      'success', false,
      'message', 'Required extensions not enabled',
      'pg_cron_enabled', cron_available,
      'pg_net_enabled', pg_net_available,
      'action_required', 'Enable pg_cron and pg_net extensions in Supabase Dashboard → Database → Extensions'
    );
    RETURN result;
  END IF;

  -- Remove existing jobs if they exist
  PERFORM cron.unschedule('auto_sync_racing_data_5min') WHERE EXISTS (
    SELECT 1 FROM cron.job WHERE jobname = 'auto_sync_racing_data_5min'
  );

  PERFORM cron.unschedule('auto_sync_soccer_data_5min') WHERE EXISTS (
    SELECT 1 FROM cron.job WHERE jobname = 'auto_sync_soccer_data_5min'
  );

  PERFORM cron.unschedule('auto_sync_soccer_fixtures_daily') WHERE EXISTS (
    SELECT 1 FROM cron.job WHERE jobname = 'auto_sync_soccer_fixtures_daily'
  );

  PERFORM cron.unschedule('auto_process_odds_queue_5min') WHERE EXISTS (
    SELECT 1 FROM cron.job WHERE jobname = 'auto_process_odds_queue_5min'
  );

  PERFORM cron.unschedule('auto_settle_bets_every_5min') WHERE EXISTS (
    SELECT 1 FROM cron.job WHERE jobname = 'auto_settle_bets_every_5min'
  );

  PERFORM cron.unschedule('detect_failures_every_15min') WHERE EXISTS (
    SELECT 1 FROM cron.job WHERE jobname = 'detect_failures_every_15min'
  );

  PERFORM cron.unschedule('aggregate_metrics_hourly') WHERE EXISTS (
    SELECT 1 FROM cron.job WHERE jobname = 'aggregate_metrics_hourly'
  );

  PERFORM cron.unschedule('cleanup_old_logs_daily') WHERE EXISTS (
    SELECT 1 FROM cron.job WHERE jobname = 'cleanup_old_logs_daily'
  );

  -- Schedule racing data sync (every 5 minutes)
  PERFORM cron.schedule(
    'auto_sync_racing_data_5min',
    '*/5 * * * *',
    'SELECT trigger_racing_sync_job();'
  );

  -- Schedule soccer fixtures sync (daily at 6 AM)
  PERFORM cron.schedule(
    'auto_sync_soccer_fixtures_daily',
    '0 6 * * *',
    'SELECT trigger_soccer_fixtures_sync_job();'
  );

  -- Schedule odds queue processor (every 5 minutes)
  PERFORM cron.schedule(
    'auto_process_odds_queue_5min',
    '*/5 * * * *',
    'SELECT trigger_odds_queue_processor();'
  );

  -- Schedule bet settlement (every 5 minutes)
  PERFORM cron.schedule(
    'auto_settle_bets_every_5min',
    '*/5 * * * *',
    'SELECT trigger_settlement_job_limited_hours();'
  );

  -- Schedule failure detection (every 15 minutes)
  PERFORM cron.schedule(
    'detect_failures_every_15min',
    '*/15 * * * *',
    'SELECT detect_and_alert_job_failures();'
  );

  -- Schedule metrics aggregation (every hour)
  PERFORM cron.schedule(
    'aggregate_metrics_hourly',
    '0 * * * *',
    'SELECT aggregate_hourly_metrics();'
  );

  -- Schedule log cleanup (daily at 2 AM)
  PERFORM cron.schedule(
    'cleanup_old_logs_daily',
    '0 2 * * *',
    'SELECT cleanup_old_logs();'
  );

  result := jsonb_build_object(
    'success', true,
    'message', 'All automation cron jobs successfully scheduled!',
    'jobs_scheduled', jsonb_build_array(
      'auto_sync_racing_data_5min (every 5 min)',
      'auto_sync_soccer_fixtures_daily (daily at 6 AM)',
      'auto_process_odds_queue_5min (every 5 min)',
      'auto_settle_bets_every_5min (every 5 min)',
      'detect_failures_every_15min (every 15 min)',
      'aggregate_metrics_hourly (hourly)',
      'cleanup_old_logs_daily (daily at 2 AM)'
    ),
    'active_hours', '11:00 AM - 10:30 PM',
    'note', 'Racing sync, Odds processing, and Settlement only run during active hours. Soccer fixtures sync runs daily at 6 AM. Monitoring runs 24/7.'
  );
  
  RETURN result;
END;
$$;

-- Attempt to schedule the cron jobs automatically
DO $$
DECLARE
  setup_result jsonb;
BEGIN
  -- Try to set app settings
  BEGIN
    PERFORM set_config('app.settings.supabase_url', current_setting('request.headers', true)::json->>'x-forwarded-host', false);
  EXCEPTION WHEN OTHERS THEN
    -- Try alternate method
    BEGIN
      PERFORM set_config('app.settings.supabase_url', 'https://' || current_setting('request.host', true), false);
    EXCEPTION WHEN OTHERS THEN
      RAISE NOTICE 'Could not auto-configure Supabase URL. Please set manually.';
    END;
  END;

  -- Schedule all jobs
  setup_result := setup_auto_sync_cron_jobs();
  RAISE NOTICE 'Setup result: %', setup_result;
EXCEPTION WHEN OTHERS THEN
  RAISE NOTICE 'Could not auto-schedule cron jobs. Error: %. You may need to enable pg_cron and pg_net extensions first, then run: SELECT setup_auto_sync_cron_jobs();', SQLERRM;
END $$;

-- Create view to monitor cron jobs
CREATE OR REPLACE VIEW automation_cron_jobs AS
SELECT 
  jobid,
  jobname,
  schedule,
  active,
  CASE
    WHEN jobname LIKE '%racing%' THEN 'Racing Data Sync'
    WHEN jobname LIKE '%fixtures%' THEN 'Soccer Fixtures Sync'
    WHEN jobname LIKE '%odds%' THEN 'Odds Queue Processor'
    WHEN jobname LIKE '%settle%' THEN 'Bet Settlement'
    WHEN jobname LIKE '%failure%' THEN 'Failure Detection'
    WHEN jobname LIKE '%metric%' THEN 'Metrics Aggregation'
    WHEN jobname LIKE '%cleanup%' THEN 'Log Cleanup'
    ELSE 'Other'
  END as job_category
FROM cron.job
WHERE jobname IN (
  'auto_sync_racing_data_5min',
  'auto_sync_soccer_fixtures_daily',
  'auto_process_odds_queue_5min',
  'auto_settle_bets_every_5min',
  'detect_failures_every_15min',
  'aggregate_metrics_hourly',
  'cleanup_old_logs_daily'
)
ORDER BY jobname;

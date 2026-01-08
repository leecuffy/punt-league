/*
  # Odds Queue Health Check System

  ## Summary
  Creates a health check system to monitor and automatically re-queue fixtures that are
  missing odds. Ensures all upcoming fixtures have odds fetched within reasonable timeframes.

  ## Functions Created

  1. `check_and_requeue_stale_fixtures()` - Main health check function
     - Finds fixtures without odds older than 30 minutes
     - Re-adds them to queue with higher priority
     - Creates alerts for fixtures > 2 hours old without odds
     - Returns statistics about re-queued fixtures

  2. `trigger_odds_health_check_job()` - Cron job wrapper
     - Calls health check function with logging
     - Records execution metrics
     - Handles errors gracefully

  ## Cron Job

  `auto_check_odds_health_15min` - Runs every 15 minutes (24/7)

  ## Health Check Logic

  - Fixtures without odds for 30+ minutes: Re-queue with priority boost
  - Fixtures without odds for 2+ hours: Create alert + re-queue with high priority
  - Only checks upcoming fixtures (start_time in future)
  - Excludes fixtures already in queue or recently failed

  ## Important Notes
  - Helps ensure no matches are displayed without betting odds
  - Automatic recovery from API failures or queue processing issues
  - Provides visibility into sync health via alerts
*/

-- Function to check and re-queue fixtures with stale odds
CREATE OR REPLACE FUNCTION check_and_requeue_stale_fixtures()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_requeued_30min integer := 0;
  v_requeued_2hour integer := 0;
  v_alerts_created integer := 0;
  v_fixture record;
BEGIN
  -- Find fixtures without odds that are older than 30 minutes
  FOR v_fixture IN
    SELECT
      f.id,
      f.league_name,
      f.start_time,
      f.sync_priority,
      f.created_at,
      EXTRACT(EPOCH FROM (now() - f.created_at)) / 60 AS minutes_old
    FROM soccer_fixtures f
    WHERE f.status = 'upcoming'
      AND f.start_time > now()
      AND f.odds_fetched_at IS NULL
      AND f.created_at < now() - interval '30 minutes'
      AND NOT EXISTS (
        SELECT 1 FROM soccer_sync_queue sq
        WHERE sq.fixture_id = f.id
          AND sq.status IN ('pending', 'processing')
      )
    ORDER BY f.start_time ASC
    LIMIT 100
  LOOP
    -- If fixture is > 2 hours old without odds, create alert
    IF v_fixture.minutes_old >= 120 THEN
      -- Create alert in automation_alerts table
      INSERT INTO automation_alerts (
        alert_type,
        severity,
        message,
        metadata
      ) VALUES (
        'odds_sync_failure',
        'high',
        'Fixture missing odds for over 2 hours: ' || v_fixture.league_name,
        jsonb_build_object(
          'fixture_id', v_fixture.id,
          'league_name', v_fixture.league_name,
          'start_time', v_fixture.start_time,
          'minutes_without_odds', v_fixture.minutes_old
        )
      );

      v_alerts_created := v_alerts_created + 1;

      -- Re-queue with very high priority
      PERFORM add_to_sync_queue(
        v_fixture.id,
        LEAST(v_fixture.sync_priority, 10) -- Boost to top 10 priority
      );

      v_requeued_2hour := v_requeued_2hour + 1;
    ELSE
      -- Re-queue with slightly boosted priority
      PERFORM add_to_sync_queue(
        v_fixture.id,
        GREATEST(v_fixture.sync_priority - 5, 1) -- Boost priority by 5
      );

      v_requeued_30min := v_requeued_30min + 1;
    END IF;
  END LOOP;

  -- Return statistics
  RETURN jsonb_build_object(
    'requeued_30min', v_requeued_30min,
    'requeued_2hour', v_requeued_2hour,
    'alerts_created', v_alerts_created,
    'total_requeued', v_requeued_30min + v_requeued_2hour,
    'checked_at', now()
  );
END;
$$;

-- Function to trigger odds health check job (for cron)
CREATE OR REPLACE FUNCTION trigger_odds_health_check_job()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_log_id uuid;
  v_start_time timestamptz;
  v_result jsonb;
BEGIN
  -- Create log entry
  INSERT INTO sync_job_logs (job_type, started_at, status)
  VALUES ('odds_health_check', now(), 'running')
  RETURNING id INTO v_log_id;

  v_start_time := clock_timestamp();

  -- Run health check
  BEGIN
    v_result := check_and_requeue_stale_fixtures();

    -- Update log with success
    UPDATE sync_job_logs
    SET
      completed_at = now(),
      status = 'success',
      execution_time_ms = EXTRACT(milliseconds FROM clock_timestamp() - v_start_time)::integer,
      metadata = v_result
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

-- Add the cron job to check odds health every 15 minutes
DO $$
DECLARE
  cron_available boolean;
BEGIN
  -- Check if pg_cron is enabled
  SELECT EXISTS (
    SELECT 1 FROM pg_extension WHERE extname = 'pg_cron'
  ) INTO cron_available;

  IF cron_available THEN
    -- Remove existing job if it exists
    PERFORM cron.unschedule('auto_check_odds_health_15min') WHERE EXISTS (
      SELECT 1 FROM cron.job WHERE jobname = 'auto_check_odds_health_15min'
    );

    -- Schedule odds health check (every 15 minutes)
    PERFORM cron.schedule(
      'auto_check_odds_health_15min',
      '*/15 * * * *',
      'SELECT trigger_odds_health_check_job();'
    );

    RAISE NOTICE 'Odds health check cron job scheduled successfully';
  ELSE
    RAISE NOTICE 'pg_cron not enabled, skipping cron job setup';
  END IF;
EXCEPTION WHEN OTHERS THEN
  RAISE NOTICE 'Could not schedule cron job: %', SQLERRM;
END $$;

-- Update the automation_cron_jobs view to include the new job
DROP VIEW IF EXISTS automation_cron_jobs;
CREATE OR REPLACE VIEW automation_cron_jobs AS
SELECT
  jobid,
  jobname,
  schedule,
  active,
  CASE
    WHEN jobname LIKE '%racing%' THEN 'Racing Data Sync'
    WHEN jobname LIKE '%fixtures%' THEN 'Soccer Fixtures Sync'
    WHEN jobname LIKE '%odds_health%' THEN 'Odds Health Check'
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
  'auto_check_odds_health_15min',
  'auto_settle_bets_every_5min',
  'detect_failures_every_15min',
  'aggregate_metrics_hourly',
  'cleanup_old_logs_daily'
)
ORDER BY jobname;

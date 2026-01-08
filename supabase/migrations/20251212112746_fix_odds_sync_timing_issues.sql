/*
  # Fix Odds Sync Timing Issues

  ## Summary
  Fixes the timing gap between fixture creation and odds fetching by:
  1. Removing time restrictions on odds queue processing (24/7 operation)
  2. Making health checks more aggressive (5min intervals, 10min threshold)
  3. Adding priority boosting for matches starting soon
  4. Improving automatic recovery from missing odds

  ## Changes

  1. Updated `trigger_odds_queue_processor()` - Remove 11:00-22:30 time restriction
  2. Updated `check_and_requeue_stale_fixtures()` - Reduce threshold from 30min to 10min
  3. Updated cron schedule for health check - Every 5 minutes instead of 15
  4. Added `immediate_fetch_odds_for_fixture()` - Fetch odds immediately for priority matches
  5. Updated queue priority logic to favor matches starting soon

  ## Security
  - Maintains existing RLS policies
  - SECURITY DEFINER functions run with proper permissions
*/

-- 1. Remove time restrictions from odds queue processor
CREATE OR REPLACE FUNCTION trigger_odds_queue_processor()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_log_id uuid;
  v_start_time timestamptz;
  v_response jsonb;
BEGIN
  -- NO TIME RESTRICTIONS - Run 24/7 to ensure all fixtures get odds quickly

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

-- 2. Make health check more aggressive - reduce threshold to 10 minutes
CREATE OR REPLACE FUNCTION check_and_requeue_stale_fixtures()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_requeued_10min integer := 0;
  v_requeued_1hour integer := 0;
  v_alerts_created integer := 0;
  v_fixture record;
BEGIN
  -- Find fixtures without odds that are older than 10 minutes (reduced from 30)
  FOR v_fixture IN
    SELECT
      f.id,
      f.league_name,
      f.start_time,
      f.sync_priority,
      f.created_at,
      EXTRACT(EPOCH FROM (now() - f.created_at)) / 60 AS minutes_old,
      EXTRACT(EPOCH FROM (f.start_time - now())) / 3600 AS hours_until_start
    FROM soccer_fixtures f
    WHERE f.status = 'upcoming'
      AND f.start_time > now()
      AND f.odds_fetched_at IS NULL
      AND f.created_at < now() - interval '10 minutes'
      AND NOT EXISTS (
        SELECT 1 FROM soccer_sync_queue sq
        WHERE sq.fixture_id = f.id
          AND sq.status IN ('pending', 'processing')
      )
    ORDER BY f.start_time ASC
    LIMIT 100
  LOOP
    -- If fixture is > 1 hour old without odds, create alert
    IF v_fixture.minutes_old >= 60 THEN
      -- Create alert in automation_alerts table
      INSERT INTO automation_alerts (
        alert_type,
        severity,
        message,
        metadata
      ) VALUES (
        'odds_sync_failure',
        'high',
        'Fixture missing odds for over 1 hour: ' || v_fixture.league_name,
        jsonb_build_object(
          'fixture_id', v_fixture.id,
          'league_name', v_fixture.league_name,
          'start_time', v_fixture.start_time,
          'minutes_without_odds', v_fixture.minutes_old,
          'hours_until_start', v_fixture.hours_until_start
        )
      );

      v_alerts_created := v_alerts_created + 1;

      -- Re-queue with very high priority (boost more for matches starting soon)
      PERFORM add_to_sync_queue(
        v_fixture.id,
        CASE
          WHEN v_fixture.hours_until_start < 24 THEN 1  -- Top priority if starting within 24h
          WHEN v_fixture.hours_until_start < 48 THEN 5  -- High priority if within 48h
          ELSE LEAST(v_fixture.sync_priority, 10)       -- Otherwise boost to top 10
        END
      );

      v_requeued_1hour := v_requeued_1hour + 1;
    ELSE
      -- Re-queue with boosted priority based on how soon match starts
      PERFORM add_to_sync_queue(
        v_fixture.id,
        CASE
          WHEN v_fixture.hours_until_start < 12 THEN GREATEST(v_fixture.sync_priority - 10, 1)
          WHEN v_fixture.hours_until_start < 24 THEN GREATEST(v_fixture.sync_priority - 7, 1)
          WHEN v_fixture.hours_until_start < 48 THEN GREATEST(v_fixture.sync_priority - 5, 1)
          ELSE GREATEST(v_fixture.sync_priority - 3, 1)
        END
      );

      v_requeued_10min := v_requeued_10min + 1;
    END IF;
  END LOOP;

  -- Return statistics
  RETURN jsonb_build_object(
    'requeued_10min', v_requeued_10min,
    'requeued_1hour', v_requeued_1hour,
    'alerts_created', v_alerts_created,
    'total_requeued', v_requeued_10min + v_requeued_1hour,
    'checked_at', now(),
    'threshold_minutes', 10,
    'message', 'Health check completed with reduced 10-minute threshold'
  );
END;
$$;

-- 3. Add function to immediately fetch odds for a specific fixture
CREATE OR REPLACE FUNCTION immediate_fetch_odds_for_fixture(
  p_fixture_id bigint
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_result jsonb;
BEGIN
  -- Check if fixture exists and doesn't have odds
  IF NOT EXISTS (
    SELECT 1 FROM soccer_fixtures
    WHERE id = p_fixture_id
      AND status = 'upcoming'
      AND odds_fetched_at IS NULL
  ) THEN
    RETURN jsonb_build_object(
      'success', false,
      'message', 'Fixture not found or already has odds'
    );
  END IF;

  -- Add to queue with highest priority
  PERFORM add_to_sync_queue(p_fixture_id, 0);

  -- Trigger immediate odds processing
  BEGIN
    v_result := net.http_post(
      url := current_setting('app.settings.supabase_url') || '/functions/v1/process-odds-queue',
      headers := jsonb_build_object(
        'Authorization', 'Bearer ' || current_setting('app.settings.service_role_key'),
        'Content-Type', 'application/json'
      ),
      body := '{}'::jsonb
    );

    RETURN jsonb_build_object(
      'success', true,
      'message', 'Odds fetch triggered',
      'fixture_id', p_fixture_id
    );
  EXCEPTION WHEN OTHERS THEN
    RETURN jsonb_build_object(
      'success', false,
      'message', 'Failed to trigger odds fetch: ' || SQLERRM,
      'fixture_id', p_fixture_id
    );
  END;
END;
$$;

-- 4. Update cron job schedules
DO $$
DECLARE
  cron_available boolean;
BEGIN
  -- Check if pg_cron is enabled
  SELECT EXISTS (
    SELECT 1 FROM pg_extension WHERE extname = 'pg_cron'
  ) INTO cron_available;

  IF cron_available THEN
    -- Remove old health check job
    PERFORM cron.unschedule('auto_check_odds_health_15min') WHERE EXISTS (
      SELECT 1 FROM cron.job WHERE jobname = 'auto_check_odds_health_15min'
    );

    -- Schedule odds health check every 5 minutes (reduced from 15)
    PERFORM cron.schedule(
      'auto_check_odds_health_5min',
      '*/5 * * * *',
      'SELECT trigger_odds_health_check_job();'
    );

    RAISE NOTICE 'Updated odds health check to run every 5 minutes (24/7)';
    RAISE NOTICE 'Removed time restrictions from odds queue processor';
  ELSE
    RAISE NOTICE 'pg_cron not enabled, skipping cron job setup';
  END IF;
EXCEPTION WHEN OTHERS THEN
  RAISE NOTICE 'Could not update cron jobs: %', SQLERRM;
END $$;

-- 5. Update the automation_cron_jobs view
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
  END as job_category,
  CASE
    WHEN jobname = 'auto_check_odds_health_5min' THEN 'Every 5 minutes (24/7) - Aggressive odds monitoring'
    WHEN jobname = 'auto_process_odds_queue_5min' THEN 'Every 5 minutes (24/7) - Now runs around the clock'
    ELSE NULL
  END as notes
FROM cron.job
WHERE jobname IN (
  'auto_sync_racing_data_5min',
  'auto_sync_soccer_fixtures_daily',
  'auto_process_odds_queue_5min',
  'auto_check_odds_health_5min',
  'auto_check_odds_health_15min',
  'auto_settle_bets_every_5min',
  'detect_failures_every_15min',
  'aggregate_metrics_hourly',
  'cleanup_old_logs_daily'
)
ORDER BY jobname;

-- 6. Grant execute permissions
GRANT EXECUTE ON FUNCTION immediate_fetch_odds_for_fixture TO authenticated;

-- 7. Add helpful comments
COMMENT ON FUNCTION trigger_odds_queue_processor() IS 'Triggers odds queue processing - NOW RUNS 24/7 (time restrictions removed)';
COMMENT ON FUNCTION check_and_requeue_stale_fixtures() IS 'Re-queues fixtures without odds after 10 minutes (reduced from 30)';
COMMENT ON FUNCTION immediate_fetch_odds_for_fixture(bigint) IS 'Immediately triggers odds fetch for a specific fixture';

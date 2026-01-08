/*
  # Fix Automation Health Check

  ## Summary
  Updates the check_automation_health function to use correct column names from settlement_job_logs table.
  The table uses 'executed_at' instead of 'completed_at' and has a different structure than sync_job_logs.

  ## Changes
  - Update check_automation_health to use executed_at for settlement logs
  - Update trigger_settlement_job_limited_hours to use correct columns
  - Add bets_settled field to settlement_job_logs if missing
*/

-- Add missing columns to settlement_job_logs if they don't exist
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'settlement_job_logs' AND column_name = 'started_at'
  ) THEN
    ALTER TABLE settlement_job_logs ADD COLUMN started_at timestamptz DEFAULT now();
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'settlement_job_logs' AND column_name = 'completed_at'
  ) THEN
    ALTER TABLE settlement_job_logs ADD COLUMN completed_at timestamptz;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'settlement_job_logs' AND column_name = 'bets_settled'
  ) THEN
    ALTER TABLE settlement_job_logs ADD COLUMN bets_settled integer DEFAULT 0;
  END IF;
END $$;

-- Update check_automation_health to use correct columns
CREATE OR REPLACE FUNCTION check_automation_health()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_result jsonb;
  v_racing_last_success timestamptz;
  v_soccer_last_success timestamptz;
  v_settlement_last_success timestamptz;
  v_active_alerts integer;
  v_pending_bets integer;
BEGIN
  -- Get last successful sync times
  SELECT MAX(completed_at) INTO v_racing_last_success
  FROM sync_job_logs
  WHERE job_type = 'racing_sync' AND status = 'success';

  SELECT MAX(completed_at) INTO v_soccer_last_success
  FROM sync_job_logs
  WHERE job_type = 'soccer_sync' AND status = 'success';

  -- Use executed_at OR completed_at for settlement logs
  SELECT COALESCE(MAX(completed_at), MAX(executed_at)) INTO v_settlement_last_success
  FROM settlement_job_logs
  WHERE status = 'success';

  -- Count active alerts
  SELECT COUNT(*) INTO v_active_alerts
  FROM alert_logs
  WHERE status = 'active';

  -- Count pending bets
  SELECT COUNT(*) INTO v_pending_bets
  FROM (
    SELECT id FROM race_bets WHERE status = 'pending'
    UNION ALL
    SELECT id FROM soccer_bets WHERE status = 'pending'
    UNION ALL
    SELECT id FROM accumulator_bets WHERE status = 'pending'
  ) all_pending;

  -- Build result object
  v_result := jsonb_build_object(
    'racing_sync', jsonb_build_object(
      'last_success', v_racing_last_success,
      'is_stale', (v_racing_last_success IS NULL OR v_racing_last_success < now() - interval '30 minutes'),
      'status', CASE
        WHEN v_racing_last_success IS NULL THEN 'unknown'
        WHEN v_racing_last_success < now() - interval '30 minutes' THEN 'stale'
        ELSE 'healthy'
      END
    ),
    'soccer_sync', jsonb_build_object(
      'last_success', v_soccer_last_success,
      'is_stale', (v_soccer_last_success IS NULL OR v_soccer_last_success < now() - interval '30 minutes'),
      'status', CASE
        WHEN v_soccer_last_success IS NULL THEN 'unknown'
        WHEN v_soccer_last_success < now() - interval '30 minutes' THEN 'stale'
        ELSE 'healthy'
      END
    ),
    'settlement', jsonb_build_object(
      'last_success', v_settlement_last_success,
      'is_stale', (v_settlement_last_success IS NULL OR v_settlement_last_success < now() - interval '30 minutes'),
      'status', CASE
        WHEN v_settlement_last_success IS NULL THEN 'unknown'
        WHEN v_settlement_last_success < now() - interval '30 minutes' THEN 'stale'
        ELSE 'healthy'
      END
    ),
    'alerts', jsonb_build_object(
      'active_count', v_active_alerts,
      'has_critical', EXISTS (
        SELECT 1 FROM alert_logs
        WHERE status = 'active' AND priority = 'critical'
      )
    ),
    'pending_bets', v_pending_bets,
    'overall_status', CASE
      WHEN v_active_alerts > 0 AND EXISTS (
        SELECT 1 FROM alert_logs WHERE status = 'active' AND priority = 'critical'
      ) THEN 'critical'
      WHEN v_active_alerts > 0 THEN 'warning'
      WHEN (v_racing_last_success < now() - interval '30 minutes' OR
            v_soccer_last_success < now() - interval '30 minutes' OR
            v_settlement_last_success < now() - interval '30 minutes') THEN 'warning'
      ELSE 'healthy'
    END,
    'checked_at', now()
  );

  RETURN v_result;
END;
$$;

-- Update trigger_settlement_job_limited_hours to use correct table structure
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
    RETURN;
  END IF;
  
  IF v_current_hour = 22 AND v_current_minute > 30 THEN
    RETURN;
  END IF;

  -- Create log entry
  INSERT INTO settlement_job_logs (started_at, executed_at, status)
  VALUES (now(), now(), 'running')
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
      bets_settled = COALESCE((v_response->'summary'->>'totalBetsSettled')::integer, 0),
      total_bets_settled = COALESCE((v_response->'summary'->>'totalBetsSettled')::integer, 0)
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

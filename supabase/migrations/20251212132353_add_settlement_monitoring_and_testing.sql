/*
  # Add Settlement Monitoring and Testing Tools

  ## Summary
  Creates helper functions for monitoring, testing, and manually triggering bet settlements.
  Provides visibility into the settlement system's health and allows admins to test and debug.

  ## New Functions
  1. `check_settlement_health()` - Comprehensive system health check
  2. `manual_settle_all_bets()` - Manually trigger settlement (admin only)
  3. `get_pending_bets_summary()` - Count of all pending bets by type
  4. `get_recent_settlement_logs()` - Recent settlement execution logs
  
  ## Usage
  - Run `SELECT check_settlement_health();` to see system status
  - Run `SELECT manual_settle_all_bets();` to immediately settle bets (admin only)
  - Run `SELECT get_pending_bets_summary();` to see what needs settling
*/

-- Function to check overall settlement system health
CREATE OR REPLACE FUNCTION check_settlement_health()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  result jsonb;
  pg_cron_enabled boolean;
  pg_net_enabled boolean;
  cron_job_exists boolean;
  cron_job_active boolean;
  last_run timestamptz;
  last_success timestamptz;
  pending_race_bets integer;
  pending_soccer_bets integer;
  pending_accumulator_bets integer;
  recent_errors integer;
BEGIN
  -- Check extensions
  SELECT EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') INTO pg_cron_enabled;
  SELECT EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_net') INTO pg_net_enabled;
  
  -- Check cron job
  IF pg_cron_enabled THEN
    SELECT 
      EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'auto_settle_bets_24_7'),
      COALESCE((SELECT active FROM cron.job WHERE jobname = 'auto_settle_bets_24_7'), false)
    INTO cron_job_exists, cron_job_active;
  ELSE
    cron_job_exists := false;
    cron_job_active := false;
  END IF;
  
  -- Get last run times
  SELECT MAX(executed_at) INTO last_run FROM settlement_job_logs;
  SELECT MAX(executed_at) INTO last_success FROM settlement_job_logs WHERE status = 'success';
  
  -- Count pending bets
  SELECT COUNT(*) INTO pending_race_bets FROM race_bets WHERE status = 'pending';
  SELECT COUNT(*) INTO pending_soccer_bets FROM soccer_bets WHERE status = 'pending';
  SELECT COUNT(*) INTO pending_accumulator_bets FROM accumulator_bets WHERE status = 'pending';
  
  -- Count recent errors
  SELECT COUNT(*) INTO recent_errors 
  FROM settlement_job_logs 
  WHERE status IN ('error', 'failed') 
    AND executed_at > now() - interval '1 hour';
  
  -- Build result
  result := jsonb_build_object(
    'system_status', CASE
      WHEN NOT pg_cron_enabled THEN 'CRITICAL: pg_cron not enabled'
      WHEN NOT pg_net_enabled THEN 'CRITICAL: pg_net not enabled'
      WHEN NOT cron_job_exists THEN 'ERROR: Cron job not scheduled'
      WHEN NOT cron_job_active THEN 'WARNING: Cron job exists but not active'
      WHEN last_success IS NULL THEN 'WARNING: No successful runs recorded'
      WHEN last_success < now() - interval '15 minutes' THEN 'WARNING: No successful run in 15+ minutes'
      WHEN recent_errors > 3 THEN 'WARNING: Multiple recent errors'
      ELSE 'HEALTHY'
    END,
    'extensions', jsonb_build_object(
      'pg_cron_enabled', pg_cron_enabled,
      'pg_net_enabled', pg_net_enabled
    ),
    'cron_job', jsonb_build_object(
      'exists', cron_job_exists,
      'active', cron_job_active,
      'name', 'auto_settle_bets_24_7',
      'schedule', '*/5 * * * *'
    ),
    'execution', jsonb_build_object(
      'last_run', last_run,
      'last_success', last_success,
      'minutes_since_last_success', EXTRACT(EPOCH FROM (now() - COALESCE(last_success, now() - interval '999 hours'))) / 60,
      'recent_errors_1h', recent_errors
    ),
    'pending_bets', jsonb_build_object(
      'racing', pending_race_bets,
      'soccer', pending_soccer_bets,
      'accumulator', pending_accumulator_bets,
      'total', pending_race_bets + pending_soccer_bets + pending_accumulator_bets
    ),
    'timestamp', now()
  );
  
  RETURN result;
END;
$$;

-- Function to manually trigger settlement (admin only)
CREATE OR REPLACE FUNCTION manual_settle_all_bets()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  is_admin boolean;
  result jsonb;
BEGIN
  -- Check if user is admin
  SELECT EXISTS (
    SELECT 1 FROM admin_users
    WHERE user_id = auth.uid()
  ) INTO is_admin;
  
  IF NOT is_admin THEN
    RETURN jsonb_build_object(
      'success', false,
      'error', 'Admin access required'
    );
  END IF;
  
  -- Trigger settlement
  PERFORM trigger_settlement_job_24_7();
  
  -- Wait a moment and get the latest log
  PERFORM pg_sleep(2);
  
  SELECT jsonb_build_object(
    'success', true,
    'message', 'Settlement triggered',
    'triggered_at', now(),
    'latest_log', (
      SELECT jsonb_build_object(
        'status', status,
        'total_settled', total_bets_settled,
        'racing', racing_bets_settled,
        'soccer', soccer_bets_settled,
        'accumulator', accumulator_bets_settled,
        'execution_time_ms', execution_time_ms,
        'error', error_message
      )
      FROM settlement_job_logs
      ORDER BY executed_at DESC
      LIMIT 1
    )
  ) INTO result;
  
  RETURN result;
END;
$$;

-- Function to get pending bets summary
CREATE OR REPLACE FUNCTION get_pending_bets_summary()
RETURNS TABLE (
  bet_type text,
  pending_count bigint,
  oldest_bet_age_hours numeric,
  newest_bet_age_minutes numeric,
  total_stake_tokens bigint
) 
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  WITH race_summary AS (
    SELECT 
      'Racing' as bet_type,
      COUNT(*) as pending_count,
      EXTRACT(EPOCH FROM (now() - MIN(placed_at))) / 3600 as oldest_age_hours,
      EXTRACT(EPOCH FROM (now() - MAX(placed_at))) / 60 as newest_age_minutes,
      SUM(stake_tokens) as total_stake
    FROM race_bets
    WHERE status = 'pending'
  ),
  soccer_summary AS (
    SELECT 
      'Soccer' as bet_type,
      COUNT(*) as pending_count,
      EXTRACT(EPOCH FROM (now() - MIN(placed_at))) / 3600 as oldest_age_hours,
      EXTRACT(EPOCH FROM (now() - MAX(placed_at))) / 60 as newest_age_minutes,
      SUM(stake) as total_stake
    FROM soccer_bets
    WHERE status = 'pending'
  ),
  accumulator_summary AS (
    SELECT 
      'Accumulator' as bet_type,
      COUNT(*) as pending_count,
      EXTRACT(EPOCH FROM (now() - MIN(created_at))) / 3600 as oldest_age_hours,
      EXTRACT(EPOCH FROM (now() - MAX(created_at))) / 60 as newest_age_minutes,
      SUM(total_stake) as total_stake
    FROM accumulator_bets
    WHERE status = 'pending'
  )
  SELECT * FROM race_summary
  UNION ALL
  SELECT * FROM soccer_summary
  UNION ALL
  SELECT * FROM accumulator_summary;
END;
$$;

-- Function to get recent settlement logs
CREATE OR REPLACE FUNCTION get_recent_settlement_logs(limit_count integer DEFAULT 10)
RETURNS TABLE (
  executed_at timestamptz,
  job_name text,
  status text,
  execution_time_ms integer,
  total_settled integer,
  racing_settled integer,
  soccer_settled integer,
  accumulator_settled integer,
  error_message text
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    l.executed_at,
    l.job_name,
    l.status,
    l.execution_time_ms,
    l.total_bets_settled,
    l.racing_bets_settled,
    l.soccer_bets_settled,
    l.accumulator_bets_settled,
    l.error_message
  FROM settlement_job_logs l
  ORDER BY l.executed_at DESC NULLS LAST
  LIMIT limit_count;
END;
$$;

-- Add helpful comments
COMMENT ON FUNCTION check_settlement_health() IS 'Comprehensive health check of the automated settlement system';
COMMENT ON FUNCTION manual_settle_all_bets() IS 'Manually trigger settlement immediately (admin only)';
COMMENT ON FUNCTION get_pending_bets_summary() IS 'Summary of all pending bets awaiting settlement';
COMMENT ON FUNCTION get_recent_settlement_logs(integer) IS 'Recent settlement execution logs with results';

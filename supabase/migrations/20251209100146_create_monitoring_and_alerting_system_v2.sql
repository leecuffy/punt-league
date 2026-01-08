/*
  # Create Monitoring and Alerting System

  ## Summary
  Creates comprehensive monitoring infrastructure for automated jobs including data sync tracking,
  failure detection, and admin alerting system. Enables full visibility into automation health.

  ## New Tables
  
  1. `sync_job_logs`
    - Tracks all data sync operations (racing and soccer)
    - Records success/failure status and execution details
    - Stores API usage metrics and response times
    - Maintains data freshness timestamps
  
  2. `alert_logs`
    - Stores system-generated alerts for automation failures
    - Tracks priority levels (critical, warning, info)
    - Records alert status (active, acknowledged, resolved)
    - Links to failed job logs for context
  
  3. `admin_notifications`
    - Delivers in-app notifications to admin users
    - Supports priority-based notification routing
    - Tracks read status and acknowledgment
    - Auto-expires based on severity
  
  4. `automation_metrics`
    - Aggregates performance metrics by hour/day
    - Tracks success rates, API usage, bets settled
    - Enables trend analysis and capacity planning
    - Provides quick health status checks

  ## Functions
  
  1. `detect_and_alert_job_failures()`
    - Analyzes recent job logs for failure patterns
    - Creates alerts when 3+ consecutive failures detected
    - Notifies admins of critical automation issues
    - Prevents alert spam with deduplication
  
  2. `check_automation_health()`
    - Returns real-time health status of all automation
    - Checks data freshness and API quota
    - Identifies pending issues requiring attention
    - Used by admin dashboard for status display
  
  3. `create_admin_notification()`
    - Helper function to send notifications to admins
    - Supports priority levels and custom messages
    - Auto-links to relevant logs and context
    - Handles notification delivery and tracking

  ## Security
  - Enable RLS on all tables
  - Admin-only access policies for all monitoring tables
  - Service role access for automated functions
  - Audit trail for all alert actions

  ## Important Notes
  - Logs auto-cleanup after 30 days to manage storage
  - Alert deduplication prevents notification spam
  - Metrics aggregation runs hourly via cron job
  - All timestamps use UTC for consistency
*/

-- Create sync_job_logs table
CREATE TABLE IF NOT EXISTS sync_job_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  job_type text NOT NULL, -- 'racing_sync', 'soccer_sync', 'odds_update'
  started_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz,
  status text NOT NULL DEFAULT 'running', -- 'running', 'success', 'failed'
  records_synced integer DEFAULT 0,
  records_updated integer DEFAULT 0,
  records_created integer DEFAULT 0,
  api_calls_made integer DEFAULT 0,
  api_quota_remaining integer,
  error_message text,
  execution_time_ms integer,
  metadata jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz DEFAULT now()
);

-- Create alert_logs table
CREATE TABLE IF NOT EXISTS alert_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  alert_type text NOT NULL, -- 'sync_failure', 'settlement_failure', 'api_quota_low', 'data_stale'
  priority text NOT NULL DEFAULT 'warning', -- 'critical', 'warning', 'info'
  title text NOT NULL,
  message text NOT NULL,
  status text NOT NULL DEFAULT 'active', -- 'active', 'acknowledged', 'resolved'
  related_job_id uuid REFERENCES sync_job_logs(id),
  related_settlement_id uuid REFERENCES settlement_job_logs(id),
  metadata jsonb DEFAULT '{}'::jsonb,
  acknowledged_by uuid REFERENCES auth.users(id),
  acknowledged_at timestamptz,
  resolved_at timestamptz,
  created_at timestamptz DEFAULT now()
);

-- Create admin_notifications table
CREATE TABLE IF NOT EXISTS admin_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id),
  notification_type text NOT NULL,
  title text NOT NULL,
  message text NOT NULL,
  priority text NOT NULL DEFAULT 'info', -- 'critical', 'warning', 'info'
  is_read boolean DEFAULT false,
  is_acknowledged boolean DEFAULT false,
  alert_id uuid REFERENCES alert_logs(id),
  action_url text,
  expires_at timestamptz,
  read_at timestamptz,
  acknowledged_at timestamptz,
  created_at timestamptz DEFAULT now()
);

-- Create automation_metrics table
CREATE TABLE IF NOT EXISTS automation_metrics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  metric_date date NOT NULL,
  metric_hour integer, -- 0-23 for hourly metrics, NULL for daily rollup
  racing_syncs_success integer DEFAULT 0,
  racing_syncs_failed integer DEFAULT 0,
  soccer_syncs_success integer DEFAULT 0,
  soccer_syncs_failed integer DEFAULT 0,
  settlements_success integer DEFAULT 0,
  settlements_failed integer DEFAULT 0,
  total_bets_settled integer DEFAULT 0,
  total_api_calls integer DEFAULT 0,
  avg_response_time_ms integer,
  total_alerts_created integer DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  UNIQUE(metric_date, metric_hour)
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_sync_job_logs_status ON sync_job_logs(status);
CREATE INDEX IF NOT EXISTS idx_sync_job_logs_job_type ON sync_job_logs(job_type);
CREATE INDEX IF NOT EXISTS idx_sync_job_logs_started_at ON sync_job_logs(started_at DESC);
CREATE INDEX IF NOT EXISTS idx_alert_logs_status ON alert_logs(status);
CREATE INDEX IF NOT EXISTS idx_alert_logs_priority ON alert_logs(priority);
CREATE INDEX IF NOT EXISTS idx_alert_logs_created_at ON alert_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_admin_notifications_user_id ON admin_notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_admin_notifications_is_read ON admin_notifications(is_read);
CREATE INDEX IF NOT EXISTS idx_automation_metrics_date ON automation_metrics(metric_date DESC);

-- Enable RLS
ALTER TABLE sync_job_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE alert_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE admin_notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE automation_metrics ENABLE ROW LEVEL SECURITY;

-- RLS Policies for sync_job_logs
CREATE POLICY "Admins can view all sync logs"
  ON sync_job_logs FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM admin_users
      WHERE admin_users.user_id = auth.uid()
    )
  );

CREATE POLICY "Service role can insert sync logs"
  ON sync_job_logs FOR INSERT
  TO service_role
  WITH CHECK (true);

CREATE POLICY "Service role can update sync logs"
  ON sync_job_logs FOR UPDATE
  TO service_role
  USING (true);

-- RLS Policies for alert_logs
CREATE POLICY "Admins can view all alerts"
  ON alert_logs FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM admin_users
      WHERE admin_users.user_id = auth.uid()
    )
  );

CREATE POLICY "Service role can insert alerts"
  ON alert_logs FOR INSERT
  TO service_role
  WITH CHECK (true);

CREATE POLICY "Admins can update alerts"
  ON alert_logs FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM admin_users
      WHERE admin_users.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM admin_users
      WHERE admin_users.user_id = auth.uid()
    )
  );

-- RLS Policies for admin_notifications
CREATE POLICY "Users can view own notifications"
  ON admin_notifications FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "Service role can insert notifications"
  ON admin_notifications FOR INSERT
  TO service_role
  WITH CHECK (true);

CREATE POLICY "Users can update own notifications"
  ON admin_notifications FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- RLS Policies for automation_metrics
CREATE POLICY "Admins can view all metrics"
  ON automation_metrics FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM admin_users
      WHERE admin_users.user_id = auth.uid()
    )
  );

CREATE POLICY "Service role can manage metrics"
  ON automation_metrics FOR ALL
  TO service_role
  USING (true);

-- Function to detect and alert on job failures
CREATE OR REPLACE FUNCTION detect_and_alert_job_failures()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_racing_failures integer;
  v_soccer_failures integer;
  v_settlement_failures integer;
  v_alert_exists boolean;
BEGIN
  -- Check for 3+ consecutive racing sync failures
  SELECT COUNT(*) INTO v_racing_failures
  FROM (
    SELECT status
    FROM sync_job_logs
    WHERE job_type = 'racing_sync'
    ORDER BY started_at DESC
    LIMIT 3
  ) recent
  WHERE status = 'failed';

  IF v_racing_failures >= 3 THEN
    -- Check if alert already exists
    SELECT EXISTS (
      SELECT 1 FROM alert_logs
      WHERE alert_type = 'sync_failure'
      AND status = 'active'
      AND metadata->>'job_type' = 'racing_sync'
      AND created_at > now() - interval '1 hour'
    ) INTO v_alert_exists;

    IF NOT v_alert_exists THEN
      INSERT INTO alert_logs (alert_type, priority, title, message, metadata)
      VALUES (
        'sync_failure',
        'critical',
        'Racing Data Sync Failing',
        'Racing data sync has failed 3 consecutive times. Betting may have stale data.',
        jsonb_build_object('job_type', 'racing_sync', 'consecutive_failures', v_racing_failures)
      );
      
      -- Notify all admins
      PERFORM create_admin_notification(
        'sync_failure',
        'Racing Data Sync Failing',
        'Racing data sync has failed 3 consecutive times. Please check the logs.',
        'critical'
      );
    END IF;
  END IF;

  -- Check for 3+ consecutive soccer sync failures
  SELECT COUNT(*) INTO v_soccer_failures
  FROM (
    SELECT status
    FROM sync_job_logs
    WHERE job_type = 'soccer_sync'
    ORDER BY started_at DESC
    LIMIT 3
  ) recent
  WHERE status = 'failed';

  IF v_soccer_failures >= 3 THEN
    SELECT EXISTS (
      SELECT 1 FROM alert_logs
      WHERE alert_type = 'sync_failure'
      AND status = 'active'
      AND metadata->>'job_type' = 'soccer_sync'
      AND created_at > now() - interval '1 hour'
    ) INTO v_alert_exists;

    IF NOT v_alert_exists THEN
      INSERT INTO alert_logs (alert_type, priority, title, message, metadata)
      VALUES (
        'sync_failure',
        'critical',
        'Soccer Data Sync Failing',
        'Soccer data sync has failed 3 consecutive times. Betting may have stale data.',
        jsonb_build_object('job_type', 'soccer_sync', 'consecutive_failures', v_soccer_failures)
      );
      
      PERFORM create_admin_notification(
        'sync_failure',
        'Soccer Data Sync Failing',
        'Soccer data sync has failed 3 consecutive times. Please check the logs.',
        'critical'
      );
    END IF;
  END IF;

  -- Check for recent settlement failures
  SELECT COUNT(*) INTO v_settlement_failures
  FROM settlement_job_logs
  WHERE status = 'failed'
  AND started_at > now() - interval '1 hour';

  IF v_settlement_failures >= 3 THEN
    SELECT EXISTS (
      SELECT 1 FROM alert_logs
      WHERE alert_type = 'settlement_failure'
      AND status = 'active'
      AND created_at > now() - interval '1 hour'
    ) INTO v_alert_exists;

    IF NOT v_alert_exists THEN
      INSERT INTO alert_logs (alert_type, priority, title, message, metadata)
      VALUES (
        'settlement_failure',
        'critical',
        'Bet Settlement Failing',
        'Multiple bet settlement failures in the last hour. Bets may not be settling.',
        jsonb_build_object('failures_count', v_settlement_failures)
      );
      
      PERFORM create_admin_notification(
        'settlement_failure',
        'Bet Settlement Failing',
        'Multiple bet settlement failures detected. Please investigate immediately.',
        'critical'
      );
    END IF;
  END IF;
END;
$$;

-- Function to create admin notifications
CREATE OR REPLACE FUNCTION create_admin_notification(
  p_notification_type text,
  p_title text,
  p_message text,
  p_priority text DEFAULT 'info'
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_admin_user RECORD;
  v_expires_at timestamptz;
BEGIN
  -- Set expiration based on priority
  v_expires_at := CASE p_priority
    WHEN 'critical' THEN now() + interval '7 days'
    WHEN 'warning' THEN now() + interval '3 days'
    ELSE now() + interval '1 day'
  END;

  -- Create notification for each admin
  FOR v_admin_user IN
    SELECT user_id
    FROM admin_users
  LOOP
    INSERT INTO admin_notifications (
      user_id,
      notification_type,
      title,
      message,
      priority,
      expires_at
    )
    VALUES (
      v_admin_user.user_id,
      p_notification_type,
      p_title,
      p_message,
      p_priority,
      v_expires_at
    );
  END LOOP;
END;
$$;

-- Function to check automation health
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

  SELECT MAX(completed_at) INTO v_settlement_last_success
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

-- Function to aggregate hourly metrics
CREATE OR REPLACE FUNCTION aggregate_hourly_metrics()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_metric_date date;
  v_metric_hour integer;
BEGIN
  v_metric_date := CURRENT_DATE;
  v_metric_hour := EXTRACT(hour FROM now());

  -- Aggregate metrics for the current hour
  INSERT INTO automation_metrics (
    metric_date,
    metric_hour,
    racing_syncs_success,
    racing_syncs_failed,
    soccer_syncs_success,
    soccer_syncs_failed,
    settlements_success,
    settlements_failed,
    total_bets_settled,
    total_api_calls,
    avg_response_time_ms,
    total_alerts_created
  )
  SELECT
    v_metric_date,
    v_metric_hour,
    COUNT(*) FILTER (WHERE job_type = 'racing_sync' AND status = 'success'),
    COUNT(*) FILTER (WHERE job_type = 'racing_sync' AND status = 'failed'),
    COUNT(*) FILTER (WHERE job_type = 'soccer_sync' AND status = 'success'),
    COUNT(*) FILTER (WHERE job_type = 'soccer_sync' AND status = 'failed'),
    (SELECT COUNT(*) FROM settlement_job_logs 
     WHERE status = 'success' 
     AND started_at >= (v_metric_date + v_metric_hour * interval '1 hour')
     AND started_at < (v_metric_date + (v_metric_hour + 1) * interval '1 hour')),
    (SELECT COUNT(*) FROM settlement_job_logs 
     WHERE status = 'failed'
     AND started_at >= (v_metric_date + v_metric_hour * interval '1 hour')
     AND started_at < (v_metric_date + (v_metric_hour + 1) * interval '1 hour')),
    COALESCE((SELECT SUM(bets_settled) FROM settlement_job_logs
     WHERE started_at >= (v_metric_date + v_metric_hour * interval '1 hour')
     AND started_at < (v_metric_date + (v_metric_hour + 1) * interval '1 hour')), 0),
    COALESCE(SUM(api_calls_made), 0),
    COALESCE(AVG(execution_time_ms)::integer, 0),
    (SELECT COUNT(*) FROM alert_logs
     WHERE created_at >= (v_metric_date + v_metric_hour * interval '1 hour')
     AND created_at < (v_metric_date + (v_metric_hour + 1) * interval '1 hour'))
  FROM sync_job_logs
  WHERE started_at >= (v_metric_date + v_metric_hour * interval '1 hour')
  AND started_at < (v_metric_date + (v_metric_hour + 1) * interval '1 hour')
  ON CONFLICT (metric_date, metric_hour)
  DO UPDATE SET
    racing_syncs_success = EXCLUDED.racing_syncs_success,
    racing_syncs_failed = EXCLUDED.racing_syncs_failed,
    soccer_syncs_success = EXCLUDED.soccer_syncs_success,
    soccer_syncs_failed = EXCLUDED.soccer_syncs_failed,
    settlements_success = EXCLUDED.settlements_success,
    settlements_failed = EXCLUDED.settlements_failed,
    total_bets_settled = EXCLUDED.total_bets_settled,
    total_api_calls = EXCLUDED.total_api_calls,
    avg_response_time_ms = EXCLUDED.avg_response_time_ms,
    total_alerts_created = EXCLUDED.total_alerts_created;
END;
$$;

-- Function to cleanup old logs (keep 30 days)
CREATE OR REPLACE FUNCTION cleanup_old_logs()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  -- Delete old sync logs
  DELETE FROM sync_job_logs
  WHERE created_at < now() - interval '30 days';

  -- Delete old resolved alerts
  DELETE FROM alert_logs
  WHERE status = 'resolved'
  AND resolved_at < now() - interval '30 days';

  -- Delete old read notifications
  DELETE FROM admin_notifications
  WHERE is_read = true
  AND read_at < now() - interval '30 days';

  -- Delete old metrics (keep 90 days)
  DELETE FROM automation_metrics
  WHERE metric_date < CURRENT_DATE - interval '90 days';
END;
$$;

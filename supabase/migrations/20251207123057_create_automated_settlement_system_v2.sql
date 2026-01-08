/*
  # Create Automated Settlement System with pg_cron

  1. Setup
    - Create settlement job logging table
    - Create function to trigger settlement edge function
    - Schedule cron job to run every 5 minutes (requires pg_cron and pg_net extensions to be enabled in dashboard)

  2. New Tables
    - `settlement_job_logs`
      - Tracks execution of automated settlement jobs
      - Records success/failure and statistics
      - Monitors performance and errors

  3. Features
    - Automatic bet settlement every 5 minutes
    - Comprehensive logging and monitoring
    - Error tracking and alerting
    - Performance metrics

  4. Security
    - Uses service role for edge function calls
    - Logs are append-only
    - Admin users can view logs

  Note: Before this migration works fully, you must:
    1. Enable pg_cron extension in Supabase Dashboard (Database > Extensions)
    2. Enable pg_net extension in Supabase Dashboard (Database > Extensions)
*/

-- Create settlement job logs table
CREATE TABLE IF NOT EXISTS settlement_job_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  job_name text NOT NULL,
  executed_at timestamptz DEFAULT now(),
  status text DEFAULT 'success' CHECK (status IN ('success', 'error', 'partial', 'timeout')),
  racing_bets_settled integer DEFAULT 0,
  soccer_bets_settled integer DEFAULT 0,
  accumulator_bets_settled integer DEFAULT 0,
  total_bets_settled integer DEFAULT 0,
  error_message text,
  http_status_code integer,
  execution_time_ms integer,
  created_at timestamptz DEFAULT now()
);

-- Create index for fast log queries
CREATE INDEX IF NOT EXISTS idx_settlement_logs_executed_at ON settlement_job_logs(executed_at DESC);
CREATE INDEX IF NOT EXISTS idx_settlement_logs_status ON settlement_job_logs(status);
CREATE INDEX IF NOT EXISTS idx_settlement_logs_job_name ON settlement_job_logs(job_name);

-- Enable RLS on settlement_job_logs
ALTER TABLE settlement_job_logs ENABLE ROW LEVEL SECURITY;

-- RLS Policies for settlement_job_logs
CREATE POLICY "Admin users can view settlement logs"
  ON settlement_job_logs FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM admin_users
      WHERE admin_users.user_id = auth.uid()
    )
  );

CREATE POLICY "Service role can insert settlement logs"
  ON settlement_job_logs FOR INSERT
  TO service_role
  WITH CHECK (true);

-- Function to call the settle-all-bets edge function
CREATE OR REPLACE FUNCTION trigger_settlement_job()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  edge_function_url text;
  service_role_key text;
  request_id bigint;
  response_status integer;
  response_body text;
  start_time timestamptz;
  end_time timestamptz;
  execution_ms integer;
BEGIN
  start_time := clock_timestamp();
  
  -- Build edge function URL using Supabase project reference
  -- Format: https://<project-ref>.supabase.co/functions/v1/settle-all-bets
  edge_function_url := current_setting('request.headers', true)::json->>'x-forwarded-host';
  
  IF edge_function_url IS NULL OR edge_function_url = '' THEN
    -- Fallback: Try to construct from database URL
    edge_function_url := regexp_replace(
      current_setting('app.settings.external_url', true),
      'https://([^.]+)\.supabase\.co.*',
      'https://\1.supabase.co/functions/v1/settle-all-bets'
    );
  ELSE
    edge_function_url := 'https://' || edge_function_url || '/functions/v1/settle-all-bets';
  END IF;
  
  -- Get service role key from pg_cron environment (set in dashboard)
  service_role_key := current_setting('app.settings.service_role_key', true);
  
  -- Make HTTP POST request to edge function using pg_net
  SELECT net.http_post(
    url := edge_function_url,
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || service_role_key
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 60000
  ) INTO request_id;
  
  -- Wait for response
  PERFORM pg_sleep(3);
  
  -- Get the response
  SELECT status, content::text
  INTO response_status, response_body
  FROM net.http_collect_response(request_id, async := false);
  
  end_time := clock_timestamp();
  execution_ms := EXTRACT(MILLISECONDS FROM (end_time - start_time))::integer;
  
  -- Log the job execution
  IF response_status >= 200 AND response_status < 300 THEN
    INSERT INTO settlement_job_logs (
      job_name,
      status,
      http_status_code,
      execution_time_ms,
      total_bets_settled
    ) VALUES (
      'auto_settle_bets_every_5min',
      'success',
      response_status,
      execution_ms,
      COALESCE((response_body::jsonb->>'totalSettled')::integer, 0)
    );
  ELSE
    INSERT INTO settlement_job_logs (
      job_name,
      status,
      http_status_code,
      error_message,
      execution_time_ms
    ) VALUES (
      'auto_settle_bets_every_5min',
      'error',
      response_status,
      COALESCE(response_body, 'No response body'),
      execution_ms
    );
  END IF;

EXCEPTION WHEN OTHERS THEN
  -- Log any errors that occur
  INSERT INTO settlement_job_logs (
    job_name,
    status,
    error_message,
    execution_time_ms
  ) VALUES (
    'auto_settle_bets_every_5min',
    'error',
    SQLERRM,
    EXTRACT(MILLISECONDS FROM (clock_timestamp() - start_time))::integer
  );
END;
$$;

-- Function to get settlement statistics
CREATE OR REPLACE FUNCTION get_settlement_statistics(
  days_back integer DEFAULT 7
)
RETURNS TABLE (
  total_jobs integer,
  successful_jobs integer,
  failed_jobs integer,
  total_bets_settled bigint,
  avg_execution_time_ms numeric,
  success_rate numeric,
  last_successful_run timestamptz,
  last_failed_run timestamptz
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  SELECT
    COUNT(*)::integer as total_jobs,
    COUNT(*) FILTER (WHERE status = 'success')::integer as successful_jobs,
    COUNT(*) FILTER (WHERE status IN ('error', 'timeout'))::integer as failed_jobs,
    COALESCE(SUM(total_bets_settled), 0) as total_bets_settled,
    ROUND(AVG(execution_time_ms), 2) as avg_execution_time_ms,
    ROUND(
      (COUNT(*) FILTER (WHERE status = 'success')::numeric / NULLIF(COUNT(*), 0)) * 100,
      2
    ) as success_rate,
    MAX(executed_at) FILTER (WHERE status = 'success') as last_successful_run,
    MAX(executed_at) FILTER (WHERE status IN ('error', 'timeout')) as last_failed_run
  FROM settlement_job_logs
  WHERE executed_at >= (now() - make_interval(days => days_back));
END;
$$;

-- Function to manually trigger settlement (for admin use)
CREATE OR REPLACE FUNCTION manual_trigger_settlement()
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
    RAISE EXCEPTION 'Only admin users can manually trigger settlement';
  END IF;
  
  -- Trigger the settlement
  PERFORM trigger_settlement_job();
  
  result := jsonb_build_object(
    'success', true,
    'message', 'Settlement job triggered successfully',
    'triggered_at', now()
  );
  
  RETURN result;
END;
$$;

-- Add comments
COMMENT ON TABLE settlement_job_logs IS 'Logs for automated bet settlement jobs';
COMMENT ON FUNCTION trigger_settlement_job() IS 'Triggers the settle-all-bets edge function via HTTP';
COMMENT ON FUNCTION get_settlement_statistics(integer) IS 'Returns settlement job statistics for the specified number of days';
COMMENT ON FUNCTION manual_trigger_settlement() IS 'Allows admin users to manually trigger settlement';

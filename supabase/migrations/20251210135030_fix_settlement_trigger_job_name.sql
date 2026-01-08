/*
  # Fix Settlement Trigger Job Name

  ## Summary
  Adds missing job_name field to settlement_job_logs INSERT statement

  ## Changes
  - Updates trigger_settlement_job_limited_hours to include job_name in log entry
*/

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
  edge_function_url text;
  service_role_key text;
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

  -- Create log entry with job_name
  INSERT INTO settlement_job_logs (job_name, started_at, status)
  VALUES ('auto_settle_bets_every_5min', now(), 'running')
  RETURNING id INTO v_log_id;

  v_start_time := clock_timestamp();

  -- Use hardcoded project URL
  edge_function_url := 'https://fixupnjlcfkdbjehkbjk.supabase.co/functions/v1/settle-all-bets';
  
  -- Use hardcoded service role key
  service_role_key := 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZpeHVwbmpsY2ZrZGJqZWhrYmprIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc2NDg3NjU4MiwiZXhwIjoyMDgwNDUyNTgyfQ.iEg2HqoMPzI9Dn7zN42TqcCVrXAj8gqU_eXTt6rW5s4';

  -- Call the unified settlement edge function
  BEGIN
    v_response := net.http_post(
      url := edge_function_url,
      headers := jsonb_build_object(
        'Authorization', 'Bearer ' || service_role_key,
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
      total_bets_settled = COALESCE((v_response->'summary'->>'totalBetsSettled')::integer, 0),
      racing_bets_settled = COALESCE((v_response->'summary'->>'racingBets')::integer, 0),
      soccer_bets_settled = COALESCE((v_response->'summary'->>'soccerBets')::integer, 0),
      accumulator_bets_settled = COALESCE((v_response->'summary'->>'accumulatorBets')::integer, 0)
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

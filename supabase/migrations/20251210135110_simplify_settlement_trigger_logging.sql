/*
  # Simplify Settlement Trigger Logging

  ## Summary
  Removes intermediate 'running' status from settlement trigger and only logs final results

  ## Changes
  - Creates log entry only after settlement completes
  - Uses allowed status values: success, error, partial, timeout
*/

CREATE OR REPLACE FUNCTION trigger_settlement_job_limited_hours()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_start_time timestamptz;
  v_response jsonb;
  v_current_hour integer;
  v_current_minute integer;
  edge_function_url text;
  service_role_key text;
  v_execution_ms integer;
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

    v_execution_ms := EXTRACT(milliseconds FROM clock_timestamp() - v_start_time)::integer;

    -- Log success
    INSERT INTO settlement_job_logs (
      job_name,
      executed_at,
      status,
      execution_time_ms,
      total_bets_settled,
      racing_bets_settled,
      soccer_bets_settled,
      accumulator_bets_settled
    ) VALUES (
      'auto_settle_bets_every_5min',
      v_start_time,
      'success',
      v_execution_ms,
      COALESCE((v_response->'summary'->>'totalBetsSettled')::integer, 0),
      COALESCE((v_response->'summary'->>'racingBets')::integer, 0),
      COALESCE((v_response->'summary'->>'soccerBets')::integer, 0),
      COALESCE((v_response->'summary'->>'accumulatorBets')::integer, 0)
    );

  EXCEPTION WHEN OTHERS THEN
    v_execution_ms := EXTRACT(milliseconds FROM clock_timestamp() - v_start_time)::integer;
    
    -- Log failure
    INSERT INTO settlement_job_logs (
      job_name,
      executed_at,
      status,
      error_message,
      execution_time_ms
    ) VALUES (
      'auto_settle_bets_every_5min',
      v_start_time,
      'error',
      SQLERRM,
      v_execution_ms
    );
  END;
END;
$$;

COMMENT ON FUNCTION trigger_settlement_job_limited_hours() IS 'Triggers bet settlement with hour restrictions (11:00-22:30)';

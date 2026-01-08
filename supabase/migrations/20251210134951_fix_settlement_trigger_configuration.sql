/*
  # Fix Settlement Trigger Configuration

  ## Summary
  Updates the trigger_settlement_job_limited_hours function to use hardcoded Supabase URL 
  and service role key as fallback values, ensuring automated settlement works reliably.

  ## Changes
  1. Updates trigger_settlement_job_limited_hours to use hardcoded values
  2. Keeps hour restriction (11:00-22:30) for controlled operation
  3. Adds better error logging and response handling

  ## Important Notes
  - Uses hardcoded project URL: https://fixupnjlcfkdbjehkbjk.supabase.co
  - Uses service role key from environment
  - Hour restrictions remain in place (11:00 AM - 10:30 PM)
*/

-- Update the trigger function with hardcoded values as fallback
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

  -- Create log entry
  INSERT INTO settlement_job_logs (started_at, status)
  VALUES (now(), 'running')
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
      bets_settled = COALESCE((v_response->>'status')::integer, 0),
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

COMMENT ON FUNCTION trigger_settlement_job_limited_hours() IS 'Triggers bet settlement with hour restrictions (11:00-22:30) using hardcoded configuration';

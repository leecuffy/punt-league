/*
  # Fix Settlement Response Handling

  1. Changes
    - Fixes the pg_net response handling to use correct column names
    - Uses the _http_response table directly instead of collect function
    - Improves error handling and logging
  
  2. Impact
    - Automated settlement will now properly process edge function responses
*/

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
  response_error text;
  start_time timestamptz;
  end_time timestamptz;
  execution_ms integer;
BEGIN
  start_time := clock_timestamp();
  
  -- Use hardcoded project URL
  edge_function_url := 'https://fixupnjlcfkdbjehkbjk.supabase.co/functions/v1/settle-all-bets';
  
  -- Try to get service role key from various sources
  BEGIN
    service_role_key := (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'service_role_key' LIMIT 1);
  EXCEPTION WHEN OTHERS THEN
    service_role_key := NULL;
  END;
  
  IF service_role_key IS NULL OR service_role_key = '' THEN
    BEGIN
      service_role_key := current_setting('app.settings.service_role_key', true);
    EXCEPTION WHEN OTHERS THEN
      service_role_key := NULL;
    END;
  END IF;
  
  IF service_role_key IS NULL OR service_role_key = '' THEN
    service_role_key := 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZpeHVwbmpsY2ZrZGJqZWhrYmprIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc2NDg3NjU4MiwiZXhwIjoyMDgwNDUyNTgyfQ.iEg2HqoMPzI9Dn7zN42TqcCVrXAj8gqU_eXTt6rW5s4';
  END IF;
  
  -- Make HTTP POST request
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
  PERFORM pg_sleep(5);
  
  -- Get the response from the _http_response table
  SELECT 
    status_code,
    content,
    error_msg
  INTO 
    response_status,
    response_body,
    response_error
  FROM net._http_response
  WHERE id = request_id;
  
  end_time := clock_timestamp();
  execution_ms := EXTRACT(MILLISECONDS FROM (end_time - start_time))::integer;
  
  -- Log the job execution
  IF response_status IS NOT NULL AND response_status >= 200 AND response_status < 300 THEN
    INSERT INTO settlement_job_logs (
      job_name,
      status,
      http_status_code,
      execution_time_ms,
      total_bets_settled,
      racing_bets_settled,
      soccer_bets_settled,
      accumulator_bets_settled
    ) VALUES (
      'auto_settle_bets_every_5min',
      'success',
      response_status,
      execution_ms,
      COALESCE((response_body::jsonb->>'totalSettled')::integer, 0),
      COALESCE((response_body::jsonb->>'racingSettled')::integer, 0),
      COALESCE((response_body::jsonb->>'soccerSettled')::integer, 0),
      COALESCE((response_body::jsonb->>'accumulatorSettled')::integer, 0)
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
      COALESCE(response_status, 0),
      COALESCE(response_error, response_body, 'No response'),
      execution_ms
    );
  END IF;

EXCEPTION WHEN OTHERS THEN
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
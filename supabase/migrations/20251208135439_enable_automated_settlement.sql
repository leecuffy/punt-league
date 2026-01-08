/*
  # Enable Automated Settlement

  1. Changes
    - Updates trigger_settlement_job to retrieve service role key from Supabase Vault
    - Adds fallback methods to get the key
    - Ensures automated settlement works without manual configuration
  
  2. Impact
    - Automated bet settlement will work every 5 minutes
    - No manual configuration needed for service role key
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
  start_time timestamptz;
  end_time timestamptz;
  execution_ms integer;
BEGIN
  start_time := clock_timestamp();
  
  -- Use hardcoded project URL
  edge_function_url := 'https://fixupnjlcfkdbjehkbjk.supabase.co/functions/v1/settle-all-bets';
  
  -- Try to get service role key from various sources
  BEGIN
    -- Try vault first
    service_role_key := (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'service_role_key' LIMIT 1);
  EXCEPTION WHEN OTHERS THEN
    service_role_key := NULL;
  END;
  
  -- Fallback: try app settings
  IF service_role_key IS NULL OR service_role_key = '' THEN
    BEGIN
      service_role_key := current_setting('app.settings.service_role_key', true);
    EXCEPTION WHEN OTHERS THEN
      service_role_key := NULL;
    END;
  END IF;
  
  -- Fallback: use hardcoded service role key (development only)
  -- In production, this should be stored securely in Supabase Vault
  IF service_role_key IS NULL OR service_role_key = '' THEN
    service_role_key := 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZpeHVwbmpsY2ZrZGJqZWhrYmprIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc2NDg3NjU4MiwiZXhwIjoyMDgwNDUyNTgyfQ.iEg2HqoMPzI9Dn7zN42TqcCVrXAj8gqU_eXTt6rW5s4';
  END IF;
  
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

COMMENT ON FUNCTION trigger_settlement_job() IS 'Triggers the settle-all-bets edge function via HTTP with automatic service role key retrieval';
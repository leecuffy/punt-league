/*
  # Fix Settlement Trigger Function URL

  1. Changes
    - Updates the trigger_settlement_job function to use the correct Supabase project URL
    - Hardcodes the URL since cron jobs don't have request context
    - Fixes the null URL error that was preventing bet settlement
  
  2. Impact
    - Automated bet settlement will now work correctly
    - Settlement jobs will be able to call the edge function properly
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
  
  -- Use hardcoded project URL since cron jobs don't have request context
  edge_function_url := 'https://fixupnjlcfkdbjehkbjk.supabase.co/functions/v1/settle-all-bets';
  
  -- Get service role key from vault or use hardcoded key
  -- Note: In production, this should be stored in Supabase Vault
  service_role_key := current_setting('app.settings.service_role_key', true);
  
  -- If service role key is not set, we can't proceed
  IF service_role_key IS NULL OR service_role_key = '' THEN
    RAISE EXCEPTION 'Service role key not configured. Set it in Supabase Dashboard: Settings > API > service_role key';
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

COMMENT ON FUNCTION trigger_settlement_job() IS 'Triggers the settle-all-bets edge function via HTTP (updated with hardcoded URL)';
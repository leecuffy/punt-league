/*
  # Enable 24/7 Bet Settlement

  ## Summary
  Removes time restrictions from automated bet settlement to enable 24/7 operation.
  This ensures bets are settled promptly regardless of the time of day.

  ## Changes
  1. Create new `trigger_settlement_job_24_7()` function without hour restrictions
  2. Keep the limited hours function as backup if needed
  3. Update cron job to use the 24/7 function instead
  
  ## Impact
  - Bets will be settled around the clock
  - No delays for events finishing outside 11:00-22:30 window
  - Improved user experience with faster settlements
  
  ## Rationale
  Racing and soccer events can finish at any time. Users expect timely settlements
  regardless of when their bets conclude. The original time restriction was likely
  added to reduce API costs, but settling bets is critical for user trust.
*/

-- Create 24/7 settlement trigger function (no time restrictions)
CREATE OR REPLACE FUNCTION trigger_settlement_job_24_7()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_start_time timestamptz;
  v_response jsonb;
  edge_function_url text;
  service_role_key text;
  v_execution_ms integer;
BEGIN
  v_start_time := clock_timestamp();

  -- Use hardcoded project URL
  edge_function_url := 'https://fixupnjlcfkdbjehkbjk.supabase.co/functions/v1/settle-all-bets';
  
  -- Use hardcoded service role key
  service_role_key := 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZpeHVwbmpsY2ZrZGJqZWhrYmprIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc2NDg3NjU4MiwiZXhwIjoyMDgwNDUyNTgyfQ.MsKnv6x32Hs8R7hH1MFr6I3G9aFZ4Rd8MXgxYHDiMDw';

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
      started_at,
      completed_at,
      executed_at,
      status,
      execution_time_ms,
      total_bets_settled,
      racing_bets_settled,
      soccer_bets_settled,
      accumulator_bets_settled
    ) VALUES (
      'auto_settle_bets_24_7',
      v_start_time,
      clock_timestamp(),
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
      started_at,
      completed_at,
      executed_at,
      status,
      error_message,
      execution_time_ms
    ) VALUES (
      'auto_settle_bets_24_7',
      v_start_time,
      clock_timestamp(),
      v_start_time,
      'error',
      SQLERRM,
      v_execution_ms
    );
  END;
END;
$$;

COMMENT ON FUNCTION trigger_settlement_job_24_7() IS 'Triggers bet settlement 24/7 without time restrictions for optimal user experience';

-- Update the cron job to use 24/7 function
DO $$
DECLARE
  cron_available boolean;
BEGIN
  -- Check if pg_cron is enabled
  SELECT EXISTS (
    SELECT 1 FROM pg_extension WHERE extname = 'pg_cron'
  ) INTO cron_available;

  IF cron_available THEN
    -- Remove old cron jobs if they exist
    PERFORM cron.unschedule(jobname) 
    FROM cron.job 
    WHERE jobname IN ('auto_settle_bets_every_5min', 'auto_settle_bets_limited_hours');

    -- Schedule new 24/7 settlement job (every 5 minutes)
    PERFORM cron.schedule(
      'auto_settle_bets_24_7',
      '*/5 * * * *',
      'SELECT trigger_settlement_job_24_7();'
    );

    RAISE NOTICE '24/7 settlement cron job scheduled successfully';
  ELSE
    RAISE NOTICE 'pg_cron not enabled. Please enable it in Supabase Dashboard to activate automated settlement.';
  END IF;
EXCEPTION WHEN OTHERS THEN
  RAISE NOTICE 'Could not update cron job: %. Settlement will need manual setup.', SQLERRM;
END $$;

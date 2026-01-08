/*
  # Add automatic status fix for races with results
  
  ## Problem
  Some races get result_data populated but status stays as 'upcoming'.
  This prevents bets from settling.
  
  ## Solution
  Create a database trigger that automatically updates status to 'result'
  whenever result_data is populated.
*/

-- Function to auto-fix race status when result_data is added
CREATE OR REPLACE FUNCTION auto_fix_race_status()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  -- If result_data is being set and status is not 'result', fix it
  IF NEW.result_data IS NOT NULL AND NEW.status != 'result' THEN
    NEW.status := 'result';
    RAISE NOTICE 'Auto-fixed race % status to result', NEW.id;
  END IF;
  
  RETURN NEW;
END;
$$;

-- Create trigger on races table
DROP TRIGGER IF EXISTS trigger_auto_fix_race_status ON races;

CREATE TRIGGER trigger_auto_fix_race_status
  BEFORE UPDATE ON races
  FOR EACH ROW
  WHEN (NEW.result_data IS NOT NULL AND OLD.status != 'result')
  EXECUTE FUNCTION auto_fix_race_status();

-- Also create a scheduled job to fix any existing issues
CREATE OR REPLACE FUNCTION fix_races_with_results_but_wrong_status()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_fixed_count integer;
BEGIN
  UPDATE races
  SET status = 'result',
      updated_at = NOW()
  WHERE result_data IS NOT NULL
  AND status != 'result'
  AND post_time < NOW() - INTERVAL '30 minutes';
  
  GET DIAGNOSTICS v_fixed_count = ROW_COUNT;
  
  RETURN jsonb_build_object(
    'success', true,
    'races_fixed', v_fixed_count,
    'timestamp', NOW()
  );
END;
$$;

-- Schedule it to run every 5 minutes
SELECT cron.schedule(
  'auto_fix_race_status_5min',
  '*/5 * * * *',
  'SELECT fix_races_with_results_but_wrong_status();'
);

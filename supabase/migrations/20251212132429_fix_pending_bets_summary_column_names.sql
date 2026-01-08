/*
  # Fix Pending Bets Summary Column Names

  ## Summary
  Fixes column name references in get_pending_bets_summary() function to match actual table schemas.

  ## Changes
  - Use correct column names for each bet type table
  - race_bets: created_at (not placed_at)
  - soccer_bets: created_at (not placed_at)
  - accumulator_bets: created_at (already correct)
*/

-- Fix the function with correct column names
CREATE OR REPLACE FUNCTION get_pending_bets_summary()
RETURNS TABLE (
  bet_type text,
  pending_count bigint,
  oldest_bet_age_hours numeric,
  newest_bet_age_minutes numeric,
  total_stake_tokens bigint
) 
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  WITH race_summary AS (
    SELECT 
      'Racing' as bet_type,
      COUNT(*) as pending_count,
      EXTRACT(EPOCH FROM (now() - MIN(created_at))) / 3600 as oldest_age_hours,
      EXTRACT(EPOCH FROM (now() - MAX(created_at))) / 60 as newest_age_minutes,
      SUM(stake_tokens) as total_stake
    FROM race_bets
    WHERE status = 'pending'
  ),
  soccer_summary AS (
    SELECT 
      'Soccer' as bet_type,
      COUNT(*) as pending_count,
      EXTRACT(EPOCH FROM (now() - MIN(created_at))) / 3600 as oldest_age_hours,
      EXTRACT(EPOCH FROM (now() - MAX(created_at))) / 60 as newest_age_minutes,
      SUM(stake::bigint) as total_stake
    FROM soccer_bets
    WHERE status = 'pending'
  ),
  accumulator_summary AS (
    SELECT 
      'Accumulator' as bet_type,
      COUNT(*) as pending_count,
      EXTRACT(EPOCH FROM (now() - MIN(created_at))) / 3600 as oldest_age_hours,
      EXTRACT(EPOCH FROM (now() - MAX(created_at))) / 60 as newest_age_minutes,
      SUM(total_stake::bigint) as total_stake
    FROM accumulator_bets
    WHERE status = 'pending'
  )
  SELECT * FROM race_summary
  UNION ALL
  SELECT * FROM soccer_summary
  UNION ALL
  SELECT * FROM accumulator_summary;
END;
$$;

COMMENT ON FUNCTION get_pending_bets_summary() IS 'Summary of all pending bets awaiting settlement with age and stake information';

/*
  # Fix Pending Bets Summary Return Types v2

  ## Summary
  Drops and recreates get_pending_bets_summary() function with correct return types.

  ## Changes
  - Drop existing function
  - Recreate with proper type casting to match function signature
*/

-- Drop the existing function
DROP FUNCTION IF EXISTS get_pending_bets_summary();

-- Recreate with correct types
CREATE OR REPLACE FUNCTION get_pending_bets_summary()
RETURNS TABLE (
  bet_type text,
  pending_count bigint,
  oldest_bet_age_hours numeric,
  newest_bet_age_minutes numeric,
  total_stake_tokens numeric
) 
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  WITH race_summary AS (
    SELECT 
      'Racing'::text as bet_type,
      COUNT(*)::bigint as pending_count,
      ROUND(EXTRACT(EPOCH FROM (now() - COALESCE(MIN(created_at), now()))) / 3600, 2)::numeric as oldest_age_hours,
      ROUND(EXTRACT(EPOCH FROM (now() - COALESCE(MAX(created_at), now()))) / 60, 2)::numeric as newest_age_minutes,
      COALESCE(SUM(stake_tokens), 0)::numeric as total_stake
    FROM race_bets
    WHERE status = 'pending'
  ),
  soccer_summary AS (
    SELECT 
      'Soccer'::text as bet_type,
      COUNT(*)::bigint as pending_count,
      ROUND(EXTRACT(EPOCH FROM (now() - COALESCE(MIN(created_at), now()))) / 3600, 2)::numeric as oldest_age_hours,
      ROUND(EXTRACT(EPOCH FROM (now() - COALESCE(MAX(created_at), now()))) / 60, 2)::numeric as newest_age_minutes,
      COALESCE(SUM(stake), 0)::numeric as total_stake
    FROM soccer_bets
    WHERE status = 'pending'
  ),
  accumulator_summary AS (
    SELECT 
      'Accumulator'::text as bet_type,
      COUNT(*)::bigint as pending_count,
      ROUND(EXTRACT(EPOCH FROM (now() - COALESCE(MIN(created_at), now()))) / 3600, 2)::numeric as oldest_age_hours,
      ROUND(EXTRACT(EPOCH FROM (now() - COALESCE(MAX(created_at), now()))) / 60, 2)::numeric as newest_age_minutes,
      COALESCE(SUM(total_stake), 0)::numeric as total_stake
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

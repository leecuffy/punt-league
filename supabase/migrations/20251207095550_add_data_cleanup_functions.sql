/*
  # Data Cleanup Functions for Soccer System

  1. New Functions
    - `cleanup_soccer_test_data()` - Safely removes all test/old soccer data
    - `cleanup_old_soccer_fixtures()` - Removes fixtures older than 7 days
    - `get_last_sync_info()` - Returns information about the last data sync

  2. Usage
    - Before first BetsAPI sync, run: SELECT cleanup_soccer_test_data();
    - This will clear all test data and prepare for real data from BetsAPI

  3. Important Notes
    - Keeps league_info table intact (has manual priority mappings)
    - Automatically cascades deletion to related bets and odds
    - Safe to run multiple times
*/

-- Function to manually cleanup all soccer test data
CREATE OR REPLACE FUNCTION cleanup_soccer_test_data()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  bets_deleted INTEGER;
  accum_deleted INTEGER;
  odds_deleted INTEGER;
  fixtures_deleted INTEGER;
  teams_deleted INTEGER;
BEGIN
  -- Delete all accumulator bets first
  DELETE FROM accumulator_bets;
  GET DIAGNOSTICS accum_deleted = ROW_COUNT;

  -- Delete all bets (has foreign keys)
  DELETE FROM soccer_bets;
  GET DIAGNOSTICS bets_deleted = ROW_COUNT;

  -- Delete all odds
  DELETE FROM soccer_odds;
  GET DIAGNOSTICS odds_deleted = ROW_COUNT;

  -- Delete all fixtures
  DELETE FROM soccer_fixtures;
  GET DIAGNOSTICS fixtures_deleted = ROW_COUNT;

  -- Delete all teams
  DELETE FROM soccer_teams;
  GET DIAGNOSTICS teams_deleted = ROW_COUNT;

  -- Keep league_info table as it has manual priority mappings

  RETURN jsonb_build_object(
    'success', true,
    'bets_deleted', bets_deleted,
    'accumulator_bets_deleted', accum_deleted,
    'odds_deleted', odds_deleted,
    'fixtures_deleted', fixtures_deleted,
    'teams_deleted', teams_deleted,
    'message', 'All soccer test data has been cleared. Ready for fresh sync from BetsAPI.'
  );
END;
$$;

-- Function to automatically cleanup old fixtures
CREATE OR REPLACE FUNCTION cleanup_old_soccer_fixtures()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  fixtures_deleted INTEGER;
BEGIN
  -- Delete fixtures older than 7 days that are finished or cancelled
  DELETE FROM soccer_fixtures
  WHERE start_time < (NOW() - INTERVAL '7 days')
    AND status IN ('finished', 'cancelled', 'postponed');
  
  GET DIAGNOSTICS fixtures_deleted = ROW_COUNT;

  -- Note: Bets and odds will be cascade deleted automatically

  RETURN jsonb_build_object(
    'success', true,
    'fixtures_deleted', fixtures_deleted
  );
END;
$$;

-- Add helper function to check last sync time
CREATE OR REPLACE FUNCTION get_last_sync_info()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  last_fixture_update TIMESTAMPTZ;
  fixture_count INTEGER;
  today_fixture_count INTEGER;
  next_5_days_count INTEGER;
BEGIN
  -- Get the most recent fixture update time
  SELECT MAX(last_updated), COUNT(*)
  INTO last_fixture_update, fixture_count
  FROM soccer_fixtures
  WHERE status = 'upcoming';

  -- Get today's fixture count
  SELECT COUNT(*)
  INTO today_fixture_count
  FROM soccer_fixtures
  WHERE status = 'upcoming'
    AND DATE(start_time) = CURRENT_DATE;

  -- Get next 5 days fixture count
  SELECT COUNT(*)
  INTO next_5_days_count
  FROM soccer_fixtures
  WHERE status = 'upcoming'
    AND start_time BETWEEN NOW() AND (NOW() + INTERVAL '5 days');

  RETURN jsonb_build_object(
    'last_sync', last_fixture_update,
    'total_fixtures', COALESCE(fixture_count, 0),
    'today_fixtures', COALESCE(today_fixture_count, 0),
    'next_5_days_fixtures', COALESCE(next_5_days_count, 0),
    'minutes_since_sync', COALESCE(EXTRACT(EPOCH FROM (NOW() - last_fixture_update)) / 60, NULL)
  );
END;
$$;

-- Grant execute permissions
GRANT EXECUTE ON FUNCTION cleanup_soccer_test_data() TO authenticated;
GRANT EXECUTE ON FUNCTION cleanup_old_soccer_fixtures() TO authenticated;
GRANT EXECUTE ON FUNCTION get_last_sync_info() TO authenticated;

-- Add helpful comments
COMMENT ON FUNCTION cleanup_soccer_test_data() IS
'Manually run this function to clear all test soccer data before the first BetsAPI sync. Usage: SELECT cleanup_soccer_test_data();';

COMMENT ON FUNCTION get_last_sync_info() IS
'Returns information about the last data sync including fixture counts. Usage: SELECT get_last_sync_info();';

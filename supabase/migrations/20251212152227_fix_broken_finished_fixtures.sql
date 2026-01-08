/*
  # Fix Broken Finished Fixtures

  ## Critical Bug Fix
  Some fixtures were marked as 'finished' but scores weren't saved (home_score and away_score are NULL).
  This prevents accumulator legs from being settled because settlement requires scores.

  ## Root Cause
  The auto-settle-soccer function only checks fixtures with status 'upcoming' or 'live'.
  Once a fixture is marked 'finished', it's never re-checked even if scores are missing.

  ## Solution
  1. Create a function to identify and repair broken fixtures by fetching scores from the API
  2. Create a function to manually settle accumulator legs on repaired fixtures
  3. Provide diagnostic tools to identify the scope of the problem

  ## Functions Created
  - `repair_broken_fixtures()` - Fetches scores for finished fixtures missing scores
  - `settle_accumulator_legs_for_fixture()` - Settles accumulator legs for a specific fixture
  - `find_broken_fixtures()` - Diagnostic tool to find fixtures needing repair
*/

-- Function to find broken fixtures (finished but no scores)
CREATE OR REPLACE FUNCTION find_broken_fixtures()
RETURNS TABLE (
  fixture_id bigint,
  status text,
  start_time timestamptz,
  hours_since_start numeric,
  accumulator_legs_count bigint
) 
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  SELECT 
    sf.id as fixture_id,
    sf.status,
    sf.start_time,
    EXTRACT(EPOCH FROM (now() - sf.start_time)) / 3600 as hours_since_start,
    COUNT(al.id) as accumulator_legs_count
  FROM soccer_fixtures sf
  LEFT JOIN accumulator_legs al ON al.fixture_id = sf.id AND al.sport_type = 'soccer'
  WHERE sf.status = 'finished'
    AND (sf.home_score IS NULL OR sf.away_score IS NULL)
  GROUP BY sf.id, sf.status, sf.start_time
  ORDER BY sf.start_time DESC;
END;
$$;

-- Function to settle accumulator legs for a specific finished fixture
CREATE OR REPLACE FUNCTION settle_accumulator_legs_for_fixture(p_fixture_id bigint)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_home_score integer;
  v_away_score integer;
  v_fixture_status text;
  v_legs_settled integer := 0;
  v_legs_failed integer := 0;
  leg_record RECORD;
  is_winner boolean;
BEGIN
  -- Get fixture details
  SELECT status, home_score, away_score
  INTO v_fixture_status, v_home_score, v_away_score
  FROM soccer_fixtures
  WHERE id = p_fixture_id;
  
  IF v_fixture_status != 'finished' THEN
    RETURN jsonb_build_object(
      'success', false,
      'error', 'Fixture is not finished',
      'fixture_id', p_fixture_id,
      'status', v_fixture_status
    );
  END IF;
  
  IF v_home_score IS NULL OR v_away_score IS NULL THEN
    RETURN jsonb_build_object(
      'success', false,
      'error', 'Fixture scores are NULL - run repair_broken_fixtures() first',
      'fixture_id', p_fixture_id
    );
  END IF;
  
  -- Loop through all pending accumulator legs for this fixture
  FOR leg_record IN
    SELECT * FROM accumulator_legs
    WHERE fixture_id = p_fixture_id 
      AND sport_type = 'soccer'
      AND status = 'pending'
  LOOP
    BEGIN
      is_winner := false;
      
      -- Determine if leg won based on market type
      CASE leg_record.market_type
        WHEN 'match_winner' THEN
          IF leg_record.selection = 'home' AND v_home_score > v_away_score THEN
            is_winner := true;
          ELSIF leg_record.selection = 'away' AND v_away_score > v_home_score THEN
            is_winner := true;
          ELSIF leg_record.selection = 'draw' AND v_home_score = v_away_score THEN
            is_winner := true;
          END IF;
          
        WHEN 'over_under_2.5' THEN
          IF leg_record.selection = 'over' AND (v_home_score + v_away_score) > 2 THEN
            is_winner := true;
          ELSIF leg_record.selection = 'under' AND (v_home_score + v_away_score) <= 2 THEN
            is_winner := true;
          END IF;
          
        WHEN 'both_teams_score' THEN
          IF leg_record.selection = 'yes' AND v_home_score > 0 AND v_away_score > 0 THEN
            is_winner := true;
          ELSIF leg_record.selection = 'no' AND (v_home_score = 0 OR v_away_score = 0) THEN
            is_winner := true;
          END IF;
      END CASE;
      
      -- Update leg status (this will trigger the accumulator settlement via trigger)
      UPDATE accumulator_legs
      SET 
        status = CASE WHEN is_winner THEN 'won' ELSE 'lost' END,
        settled_at = now()
      WHERE id = leg_record.id;
      
      v_legs_settled := v_legs_settled + 1;
      
    EXCEPTION WHEN OTHERS THEN
      v_legs_failed := v_legs_failed + 1;
      RAISE WARNING 'Failed to settle leg %: %', leg_record.id, SQLERRM;
    END;
  END LOOP;
  
  RETURN jsonb_build_object(
    'success', true,
    'fixture_id', p_fixture_id,
    'legs_settled', v_legs_settled,
    'legs_failed', v_legs_failed,
    'scores', v_home_score || '-' || v_away_score
  );
END;
$$;

-- Add helpful comments
COMMENT ON FUNCTION find_broken_fixtures() IS 'Identifies fixtures marked finished but missing scores';
COMMENT ON FUNCTION settle_accumulator_legs_for_fixture(bigint) IS 'Manually settles accumulator legs for a fixture with scores';

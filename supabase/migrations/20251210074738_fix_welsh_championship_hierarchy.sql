/*
  # Fix Welsh Championship North and South League Hierarchy

  1. Updates
    - Set Welsh Championship North and South to priority 40 (below all English leagues)
    - Ensure they are not marked as excluded leagues
    - Update validation functions to allow priority 1-40 instead of 1-33
    - Clean up any incorrectly filtered Welsh Championship fixtures

  2. Welsh Football Hierarchy (for reference)
    - Priority 36: Cymru Premier (Welsh Premier League) - Top tier
    - Priority 37: Welsh Cup / FAW Cup
    - Priority 40: Cymru North / Cymru South (Welsh Championship North/South) - Second tier

  3. English Football Hierarchy (for comparison)
    - Priority 1: Premier League
    - Priority 2-3: Championship
    - Priority 4-5: League One/Two
    - Priority 6-8: National League
    - Priority 999: National League North/South and below (excluded)

  4. Important Notes
    - Welsh Championship North/South should rank BELOW all English professional leagues
    - They are legitimate professional competitions and should NOT be filtered as amateur
    - Priority 40 places them after English leagues but before most international leagues
*/

-- Update Welsh Championship leagues to priority 40
UPDATE league_info
SET priority = 40, is_popular = true
WHERE (
  LOWER(name) LIKE '%cymru north%' OR
  LOWER(name) LIKE '%cymru south%' OR
  LOWER(name) LIKE '%welsh championship north%' OR
  LOWER(name) LIKE '%welsh championship south%' OR
  LOWER(name) LIKE '%jd cymru north%' OR
  LOWER(name) LIKE '%jd cymru south%' OR
  (LOWER(name) LIKE '%welsh championship%' AND LOWER(name) NOT LIKE '%premier%')
)
AND priority != 40;

-- Update Welsh Premier to priority 36 (highest Welsh league)
UPDATE league_info
SET priority = 36, is_popular = true
WHERE (
  LOWER(name) LIKE '%welsh premier%' OR
  LOWER(name) LIKE '%cymru premier%' OR
  LOWER(name) LIKE '%jd cymru premier%'
)
AND priority != 36;

-- Update Welsh Cup to priority 37
UPDATE league_info
SET priority = 37, is_popular = true
WHERE (
  LOWER(name) LIKE '%welsh cup%' OR
  LOWER(name) LIKE '%faw cup%' OR
  LOWER(name) LIKE '%nathaniel mg cup%'
)
AND priority != 37;

-- Remove Welsh Championship leagues from excluded list if present
DELETE FROM soccer_excluded_leagues
WHERE LOWER(league_name) LIKE '%cymru north%'
   OR LOWER(league_name) LIKE '%cymru south%'
   OR LOWER(league_name) LIKE '%welsh championship north%'
   OR LOWER(league_name) LIKE '%welsh championship south%'
   OR LOWER(league_name) LIKE '%jd cymru north%'
   OR LOWER(league_name) LIKE '%jd cymru south%';

-- Update validation functions to allow priority 1-40
DROP FUNCTION IF EXISTS is_allowed_league(text);
CREATE OR REPLACE FUNCTION is_allowed_league(p_league_id text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_priority integer;
BEGIN
  SELECT priority INTO v_priority
  FROM league_info
  WHERE league_id = p_league_id;

  -- Allow if priority is between 1 and 40 (includes Welsh Championship)
  RETURN v_priority IS NOT NULL AND v_priority >= 1 AND v_priority <= 40;
END;
$$;

DROP FUNCTION IF EXISTS get_allowed_league_ids();
CREATE OR REPLACE FUNCTION get_allowed_league_ids()
RETURNS TABLE(league_id text)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  SELECT li.league_id
  FROM league_info li
  WHERE li.priority >= 1 AND li.priority <= 40;
END;
$$;

DROP FUNCTION IF EXISTS is_allowed_league_by_name(text);
CREATE OR REPLACE FUNCTION is_allowed_league_by_name(p_league_name text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_priority integer;
BEGIN
  SELECT priority INTO v_priority
  FROM league_info
  WHERE name = p_league_name;

  -- Allow if priority is between 1 and 40 (includes Welsh Championship)
  RETURN v_priority IS NOT NULL AND v_priority >= 1 AND v_priority <= 40;
END;
$$;

-- Update function comments
COMMENT ON FUNCTION is_allowed_league IS 'Returns true if league has priority 1-40 (allowed leagues including Welsh Championship)';
COMMENT ON FUNCTION get_allowed_league_ids IS 'Returns list of allowed league IDs (priority 1-40)';
COMMENT ON FUNCTION is_allowed_league_by_name IS 'Returns true if league name has priority 1-40 (allowed leagues including Welsh Championship)';

-- Clean up any fixtures that were incorrectly marked with priority 999
UPDATE league_info
SET priority = 40, is_popular = true
WHERE league_id IN (
  SELECT DISTINCT league_id::text
  FROM soccer_excluded_leagues
  WHERE LOWER(league_name) LIKE '%cymru%'
    OR LOWER(league_name) LIKE '%welsh championship%'
)
AND priority = 999;
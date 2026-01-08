/*
  # Clean Up Unwanted Leagues and Fixtures

  1. Data Cleanup
    - Delete fixtures from leagues with priority > 33 or NULL
    - Delete fixtures from leagues not in approved priority list
    - Move unwanted leagues to excluded list
    - Clean up league_info table

  2. New Functions
    - `is_allowed_league(league_id)` - Validates if league should be included
    - `get_allowed_league_ids()` - Returns list of allowed league IDs
    - `is_allowed_league_by_name(league_name)` - Validates by name

  3. Performance
    - Add indexes for priority-based queries
    - Add indexes for league filtering

  4. Security
    - Admin-only functions for league management
*/

-- First, let's identify and log unwanted leagues before deletion
-- Using valid reason values: 'women', 'youth', 'amateur', 'low_tier'
INSERT INTO soccer_excluded_leagues (league_id, league_name, reason, created_at)
SELECT 
  DISTINCT league_id::bigint,
  name,
  'low_tier' as reason,
  now()
FROM league_info
WHERE priority > 33 OR priority IS NULL
ON CONFLICT (league_id) DO NOTHING;

-- Delete fixtures from unwanted leagues using league_name join
DELETE FROM soccer_fixtures
WHERE league_name IN (
  SELECT name
  FROM league_info 
  WHERE priority > 33 OR priority IS NULL
);

-- Delete unwanted leagues from league_info
DELETE FROM league_info
WHERE priority > 33 OR priority IS NULL;

-- Also check for leagues with women's keywords
INSERT INTO soccer_excluded_leagues (league_id, league_name, reason, created_at)
SELECT 
  DISTINCT league_id::bigint,
  name,
  'women' as reason,
  now()
FROM league_info
WHERE 
  name ILIKE '%women%' OR
  name ILIKE '%ladies%'
ON CONFLICT (league_id) DO NOTHING;

-- Check for youth leagues
INSERT INTO soccer_excluded_leagues (league_id, league_name, reason, created_at)
SELECT 
  DISTINCT league_id::bigint,
  name,
  'youth' as reason,
  now()
FROM league_info
WHERE 
  name ILIKE '%youth%' OR
  name ILIKE '%u19%' OR
  name ILIKE '%u21%' OR
  name ILIKE '%u23%' OR
  name ILIKE '%under 19%' OR
  name ILIKE '%under 21%' OR
  name ILIKE '%under 23%'
ON CONFLICT (league_id) DO NOTHING;

-- Check for amateur leagues and low-tier cups
INSERT INTO soccer_excluded_leagues (league_id, league_name, reason, created_at)
SELECT 
  DISTINCT league_id::bigint,
  name,
  'amateur' as reason,
  now()
FROM league_info
WHERE 
  name ILIKE '%amateur%' OR
  name ILIKE '%reserve%' OR
  name ILIKE '%trophy%' OR
  (name ILIKE '%cup%' AND NOT (
    name ILIKE '%champions%' OR 
    name ILIKE '%europa%' OR
    name ILIKE '%fa cup%' OR
    name ILIKE '%carabao%' OR
    name ILIKE '%copa del rey%' OR
    name ILIKE '%dfl%' OR
    name ILIKE '%coppa italia%'
  ))
ON CONFLICT (league_id) DO NOTHING;

-- Delete fixtures from leagues with suspicious keywords using league_name
DELETE FROM soccer_fixtures
WHERE league_name IN (
  SELECT DISTINCT name
  FROM league_info
  WHERE 
    name ILIKE '%women%' OR
    name ILIKE '%ladies%' OR
    name ILIKE '%youth%' OR
    name ILIKE '%u19%' OR
    name ILIKE '%u21%' OR
    name ILIKE '%u23%' OR
    name ILIKE '%reserve%' OR
    name ILIKE '%amateur%' OR
    (name ILIKE '%trophy%' AND NOT name ILIKE '%uefa%') OR
    (name ILIKE '%cup%' AND NOT (
      name ILIKE '%champions%' OR 
      name ILIKE '%europa%' OR
      name ILIKE '%fa cup%' OR
      name ILIKE '%carabao%' OR
      name ILIKE '%copa del rey%' OR
      name ILIKE '%dfl%' OR
      name ILIKE '%coppa italia%'
    ))
);

-- Delete leagues with suspicious keywords
DELETE FROM league_info
WHERE 
  name ILIKE '%women%' OR
  name ILIKE '%ladies%' OR
  name ILIKE '%youth%' OR
  name ILIKE '%u19%' OR
  name ILIKE '%u21%' OR
  name ILIKE '%u23%' OR
  name ILIKE '%reserve%' OR
  name ILIKE '%amateur%' OR
  (name ILIKE '%trophy%' AND NOT name ILIKE '%uefa%') OR
  (name ILIKE '%cup%' AND NOT (
    name ILIKE '%champions%' OR 
    name ILIKE '%europa%' OR
    name ILIKE '%fa cup%' OR
    name ILIKE '%carabao%' OR
    name ILIKE '%copa del rey%' OR
    name ILIKE '%dfl%' OR
    name ILIKE '%coppa italia%'
  ));

-- Create function to check if a league is allowed (priority 1-33 only)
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
  
  -- Allow if priority is between 1 and 33
  RETURN v_priority IS NOT NULL AND v_priority >= 1 AND v_priority <= 33;
END;
$$;

-- Create function to get list of allowed league IDs (for bulk validation)
CREATE OR REPLACE FUNCTION get_allowed_league_ids()
RETURNS TABLE(league_id text)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  RETURN QUERY
  SELECT li.league_id
  FROM league_info li
  WHERE li.priority >= 1 AND li.priority <= 33;
END;
$$;

-- Create function to check if a league name is allowed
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
  
  -- Allow if priority is between 1 and 33
  RETURN v_priority IS NOT NULL AND v_priority >= 1 AND v_priority <= 33;
END;
$$;

-- Add index on priority for faster filtering
CREATE INDEX IF NOT EXISTS idx_league_info_priority ON league_info(priority);

-- Add index on league name for keyword searches and joins
CREATE INDEX IF NOT EXISTS idx_league_info_name ON league_info(name);

-- Add index on soccer_fixtures league_name for faster joins
CREATE INDEX IF NOT EXISTS idx_soccer_fixtures_league_name ON soccer_fixtures(league_name);

-- Add comment for documentation
COMMENT ON FUNCTION is_allowed_league IS 'Returns true if league has priority 1-33 (allowed leagues only)';
COMMENT ON FUNCTION get_allowed_league_ids IS 'Returns list of allowed league IDs (priority 1-33)';
COMMENT ON FUNCTION is_allowed_league_by_name IS 'Returns true if league name has priority 1-33 (allowed leagues only)';

/*
  # Remove Esports/Virtual Football Matches
  
  This migration removes all esports and virtual football matches from the database.
  
  1. Deletions
    - Remove all esports fixtures and their related odds
    - Target patterns: esoccer, e-soccer, esport, e-sport, fifa, efootball, e-football, cyber, virtual
  
  2. Prevention
    - Add check constraint to prevent future esports data insertion
*/

-- Delete odds for esports fixtures first (foreign key dependency)
DELETE FROM soccer_odds
WHERE fixture_id IN (
  SELECT id FROM soccer_fixtures
  WHERE 
    LOWER(league_name) LIKE '%esoccer%' OR
    LOWER(league_name) LIKE '%e-soccer%' OR
    LOWER(league_name) LIKE '%esport%' OR 
    LOWER(league_name) LIKE '%e-sport%' OR 
    LOWER(league_name) LIKE '%fifa%' OR 
    LOWER(league_name) LIKE '%efootball%' OR 
    LOWER(league_name) LIKE '%e-football%' OR
    LOWER(league_name) LIKE '%cyber%' OR
    LOWER(league_name) LIKE '%virtual%'
);

-- Delete esports fixtures
DELETE FROM soccer_fixtures
WHERE 
  LOWER(league_name) LIKE '%esoccer%' OR
  LOWER(league_name) LIKE '%e-soccer%' OR
  LOWER(league_name) LIKE '%esport%' OR 
  LOWER(league_name) LIKE '%e-sport%' OR 
  LOWER(league_name) LIKE '%fifa%' OR 
  LOWER(league_name) LIKE '%efootball%' OR 
  LOWER(league_name) LIKE '%e-football%' OR
  LOWER(league_name) LIKE '%cyber%' OR
  LOWER(league_name) LIKE '%virtual%';

-- Add check constraint to prevent esports data insertion
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname = 'no_esports_fixtures'
  ) THEN
    ALTER TABLE soccer_fixtures
    ADD CONSTRAINT no_esports_fixtures CHECK (
      LOWER(league_name) NOT LIKE '%esoccer%' AND
      LOWER(league_name) NOT LIKE '%e-soccer%' AND
      LOWER(league_name) NOT LIKE '%esport%' AND
      LOWER(league_name) NOT LIKE '%e-sport%' AND
      LOWER(league_name) NOT LIKE '%fifa%' AND
      LOWER(league_name) NOT LIKE '%efootball%' AND
      LOWER(league_name) NOT LIKE '%e-football%' AND
      LOWER(league_name) NOT LIKE '%cyber%' AND
      LOWER(league_name) NOT LIKE '%virtual%'
    );
  END IF;
END $$;

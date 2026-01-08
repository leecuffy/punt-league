/*
  # Add Team News Fields to Soccer Fixtures

  1. Changes
    - Add `team_news` JSONB column to store lineup, injuries, form data, etc.
    - Add `team_news_posted` boolean to track if pre-match post was made
    - Add `team_news_updated_at` timestamp for tracking when news was last updated
    - Add `is_major_match` boolean for prioritizing important fixtures
    - Add indexes for efficient querying

  2. Team News Structure
    - home_lineup: Array of player objects
    - away_lineup: Array of player objects
    - home_injuries: Array of injury/suspension info
    - away_injuries: Array of injury/suspension info
    - home_form: Recent results array
    - away_form: Recent results array
    - head_to_head: Historical data
    - betting_insights: Key betting angles
    - match_importance: Rating 1-10
    - notes: Manager quotes, tactical analysis, etc.

  3. Security
    - No RLS changes needed (inherits from soccer_fixtures)
*/

-- Add team news fields to soccer_fixtures
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'soccer_fixtures' AND column_name = 'team_news'
  ) THEN
    ALTER TABLE soccer_fixtures ADD COLUMN team_news JSONB DEFAULT NULL;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'soccer_fixtures' AND column_name = 'team_news_posted'
  ) THEN
    ALTER TABLE soccer_fixtures ADD COLUMN team_news_posted boolean DEFAULT false;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'soccer_fixtures' AND column_name = 'team_news_updated_at'
  ) THEN
    ALTER TABLE soccer_fixtures ADD COLUMN team_news_updated_at timestamptz DEFAULT NULL;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'soccer_fixtures' AND column_name = 'is_major_match'
  ) THEN
    ALTER TABLE soccer_fixtures ADD COLUMN is_major_match boolean DEFAULT false;
  END IF;
END $$;

-- Create indexes for efficient querying
CREATE INDEX IF NOT EXISTS idx_soccer_fixtures_team_news_posted
  ON soccer_fixtures(team_news_posted)
  WHERE team_news_posted = false;

CREATE INDEX IF NOT EXISTS idx_soccer_fixtures_is_major_match
  ON soccer_fixtures(is_major_match)
  WHERE is_major_match = true;

CREATE INDEX IF NOT EXISTS idx_soccer_fixtures_prematch_query
  ON soccer_fixtures(start_time, team_news_posted, league_name)
  WHERE status = 'upcoming' AND team_news_posted = false;

-- Function to automatically mark major matches
CREATE OR REPLACE FUNCTION mark_major_matches()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  -- Mark Premier League matches as major
  UPDATE soccer_fixtures
  SET is_major_match = true
  WHERE league_name = 'England Premier League'
    AND status = 'upcoming'
    AND start_time >= NOW()
    AND is_major_match = false;

  -- Mark derby matches and top 6 clashes as major
  UPDATE soccer_fixtures sf
  SET is_major_match = true
  FROM soccer_teams ht, soccer_teams at
  WHERE sf.home_team_id = ht.id
    AND sf.away_team_id = at.id
    AND sf.status = 'upcoming'
    AND sf.start_time >= NOW()
    AND (
      -- Top teams
      (ht.name IN ('Manchester City', 'Arsenal', 'Liverpool', 'Chelsea', 'Manchester United', 'Tottenham')
       AND at.name IN ('Manchester City', 'Arsenal', 'Liverpool', 'Chelsea', 'Manchester United', 'Tottenham'))
      -- Derby matches (add more as needed)
      OR (ht.name = 'Manchester United' AND at.name = 'Manchester City')
      OR (ht.name = 'Manchester City' AND at.name = 'Manchester United')
      OR (ht.name = 'Liverpool' AND at.name = 'Everton')
      OR (ht.name = 'Everton' AND at.name = 'Liverpool')
      OR (ht.name = 'Arsenal' AND at.name = 'Tottenham')
      OR (ht.name = 'Tottenham' AND at.name = 'Arsenal')
      OR (ht.name = 'Chelsea' AND at.name = 'Arsenal')
      OR (ht.name = 'Arsenal' AND at.name = 'Chelsea')
    )
    AND sf.is_major_match = false;

  -- Log the update
  INSERT INTO sync_job_logs (job_type, status, metadata)
  VALUES (
    'mark_major_matches',
    'success',
    jsonb_build_object('message', 'Major matches marked successfully')
  );
END;
$$;

-- Run once to mark existing major matches
SELECT mark_major_matches();

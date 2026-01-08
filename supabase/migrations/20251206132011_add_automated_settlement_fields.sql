/*
  # Add Automated Settlement Fields

  1. Changes to `races` table
    - Add `external_id` (text) - The Racing API's unique race ID for matching results
    - Add index on external_id for fast lookups

  2. Changes to `race_bets` table
    - Add `final_odds_used` (text) - Tracks which odds were actually used for settlement
    
  3. Changes to `race_runners` table  
    - Add `best_odds` (text) - Stores highest available odds (best_odds priority)
    - Add `starting_price` (text) - Official SP when race starts
    - Add `finish_position` (integer) - Final finishing position
*/

-- Add external_id to races table for API matching
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'races' AND column_name = 'external_id'
  ) THEN
    ALTER TABLE races ADD COLUMN external_id text;
    CREATE INDEX IF NOT EXISTS idx_races_external_id ON races(external_id);
  END IF;
END $$;

-- Add final_odds_used to race_bets for settlement tracking
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'race_bets' AND column_name = 'final_odds_used'
  ) THEN
    ALTER TABLE race_bets ADD COLUMN final_odds_used text;
  END IF;
END $$;

-- Add best_odds, starting_price, and finish_position to race_runners
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'race_runners' AND column_name = 'best_odds'
  ) THEN
    ALTER TABLE race_runners ADD COLUMN best_odds text;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'race_runners' AND column_name = 'starting_price'
  ) THEN
    ALTER TABLE race_runners ADD COLUMN starting_price text;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'race_runners' AND column_name = 'finish_position'
  ) THEN
    ALTER TABLE race_runners ADD COLUMN finish_position integer;
    CREATE INDEX IF NOT EXISTS idx_race_runners_finish_position ON race_runners(race_id, finish_position);
  END IF;
END $$;

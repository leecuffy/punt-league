/*
  # Add runner_id Foreign Key to race_bets Table

  1. Changes
    - Add `runner_id` column to `race_bets` table as foreign key to `race_runners(id)`
    - Keep existing `selection` column for backward compatibility and display
    - Add index on `runner_id` for query performance
    - Set runner_id as nullable to allow backfilling of existing bets

  2. Purpose
    - Enable proper relational joins between race_bets and race_runners
    - Fix auto-settlement system that was broken due to missing relationship
    - Improve query performance for settlement operations

  3. Migration Strategy
    - Column is nullable to allow existing bets without runner_id
    - Next migration will backfill runner_id for existing pending bets
    - Future bets will require runner_id to be set
*/

-- Add runner_id column as foreign key to race_runners
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'race_bets' AND column_name = 'runner_id'
  ) THEN
    ALTER TABLE race_bets 
    ADD COLUMN runner_id uuid REFERENCES race_runners(id) ON DELETE CASCADE;
  END IF;
END $$;

-- Create index for performance
CREATE INDEX IF NOT EXISTS idx_race_bets_runner_id ON race_bets(runner_id);

-- Create composite index for settlement queries
CREATE INDEX IF NOT EXISTS idx_race_bets_status_race_id ON race_bets(status, race_id) WHERE status = 'pending';
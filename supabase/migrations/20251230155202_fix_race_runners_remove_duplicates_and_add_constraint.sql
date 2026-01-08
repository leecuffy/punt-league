/*
  # Fix Race Runners - Remove Duplicates and Add Stable IDs

  **CRITICAL BUG FIX**

  ## Problem
  The sync-racing-data function was deleting and re-inserting race runners,
  causing runner IDs to change. This broke bet placement when users tried to
  bet on runners that were deleted and re-inserted with new IDs during sync.

  ## Solution
  1. Remove duplicate runners (keep most recent)
  2. Add unique constraint on (race_id, runner_number)
  3. This allows UPSERT operations to keep the same IDs
  4. Runner IDs will now remain stable across syncs
  5. Users can safely place bets without foreign key violations

  ## Changes
  - Remove duplicate race_runners
  - Add unique constraint to race_runners table
  - Allows sync function to use conflict resolution (ON CONFLICT)
*/

-- Step 1: Remove duplicate runners, keeping the most recent one
DELETE FROM race_runners
WHERE id IN (
  SELECT id
  FROM (
    SELECT 
      id,
      race_id,
      runner_number,
      ROW_NUMBER() OVER (
        PARTITION BY race_id, runner_number 
        ORDER BY created_at DESC, id DESC
      ) as rn
    FROM race_runners
  ) duplicates
  WHERE rn > 1
);

-- Step 2: Add unique constraint to ensure stable IDs
ALTER TABLE race_runners
  DROP CONSTRAINT IF EXISTS race_runners_race_id_runner_number_unique;

ALTER TABLE race_runners
  ADD CONSTRAINT race_runners_race_id_runner_number_unique
  UNIQUE (race_id, runner_number);

-- Step 3: Add index on the unique constraint for performance
CREATE INDEX IF NOT EXISTS idx_race_runners_race_runner_number
  ON race_runners(race_id, runner_number);

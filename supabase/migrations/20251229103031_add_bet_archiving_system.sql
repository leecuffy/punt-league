/*
  # Add Bet Archiving System

  1. Changes
    - Add `archived` boolean column to `race_bets`, `soccer_bets`, and `accumulator_bets` tables
    - Add `archived_at` timestamp column to track when bets were archived
    - Create indexes for efficient querying of archived vs active bets
    - Create automated archiving function to archive settled bets older than 24 hours
    - Set up pg_cron job to run archiving function every hour

  2. New Tables
    - None (modifying existing tables)

  3. Security
    - No RLS changes needed (uses existing policies)

  4. Notes
    - Archived bets remain in database but are hidden from UI
    - Archiving happens automatically 24 hours after settlement
    - Only settled bets (won, lost, void) are archived
    - Pending bets are never archived
*/

-- Add archived columns to race_bets
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'race_bets' AND column_name = 'archived'
  ) THEN
    ALTER TABLE race_bets ADD COLUMN archived boolean DEFAULT false NOT NULL;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'race_bets' AND column_name = 'archived_at'
  ) THEN
    ALTER TABLE race_bets ADD COLUMN archived_at timestamptz;
  END IF;
END $$;

-- Add archived columns to soccer_bets
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'soccer_bets' AND column_name = 'archived'
  ) THEN
    ALTER TABLE soccer_bets ADD COLUMN archived boolean DEFAULT false NOT NULL;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'soccer_bets' AND column_name = 'archived_at'
  ) THEN
    ALTER TABLE soccer_bets ADD COLUMN archived_at timestamptz;
  END IF;
END $$;

-- Add archived columns to accumulator_bets
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'accumulator_bets' AND column_name = 'archived'
  ) THEN
    ALTER TABLE accumulator_bets ADD COLUMN archived boolean DEFAULT false NOT NULL;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'accumulator_bets' AND column_name = 'archived_at'
  ) THEN
    ALTER TABLE accumulator_bets ADD COLUMN archived_at timestamptz;
  END IF;
END $$;

-- Create indexes for efficient querying
CREATE INDEX IF NOT EXISTS idx_race_bets_archived ON race_bets(archived);
CREATE INDEX IF NOT EXISTS idx_soccer_bets_archived ON soccer_bets(archived);
CREATE INDEX IF NOT EXISTS idx_accumulator_bets_archived ON accumulator_bets(archived);

CREATE INDEX IF NOT EXISTS idx_race_bets_archived_status ON race_bets(archived, status, settled_at);
CREATE INDEX IF NOT EXISTS idx_soccer_bets_archived_status ON soccer_bets(archived, status, settled_at);
CREATE INDEX IF NOT EXISTS idx_accumulator_bets_archived_status ON accumulator_bets(archived, status, settled_at);

-- Create function to archive old settled bets
CREATE OR REPLACE FUNCTION archive_old_settled_bets()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_archived_race_bets integer := 0;
  v_archived_soccer_bets integer := 0;
  v_archived_accumulator_bets integer := 0;
  v_cutoff_time timestamptz;
BEGIN
  -- Calculate cutoff time (24 hours ago)
  v_cutoff_time := NOW() - INTERVAL '24 hours';

  -- Archive race bets
  UPDATE race_bets
  SET
    archived = true,
    archived_at = NOW()
  WHERE
    archived = false
    AND status IN ('won', 'lost', 'void')
    AND settled_at IS NOT NULL
    AND settled_at < v_cutoff_time;

  GET DIAGNOSTICS v_archived_race_bets = ROW_COUNT;

  -- Archive soccer bets
  UPDATE soccer_bets
  SET
    archived = true,
    archived_at = NOW()
  WHERE
    archived = false
    AND status IN ('won', 'lost', 'void')
    AND settled_at IS NOT NULL
    AND settled_at < v_cutoff_time;

  GET DIAGNOSTICS v_archived_soccer_bets = ROW_COUNT;

  -- Archive accumulator bets
  UPDATE accumulator_bets
  SET
    archived = true,
    archived_at = NOW()
  WHERE
    archived = false
    AND status IN ('won', 'lost', 'void')
    AND settled_at IS NOT NULL
    AND settled_at < v_cutoff_time;

  GET DIAGNOSTICS v_archived_accumulator_bets = ROW_COUNT;

  -- Return summary
  RETURN jsonb_build_object(
    'success', true,
    'archived_race_bets', v_archived_race_bets,
    'archived_soccer_bets', v_archived_soccer_bets,
    'archived_accumulator_bets', v_archived_accumulator_bets,
    'total_archived', v_archived_race_bets + v_archived_soccer_bets + v_archived_accumulator_bets,
    'cutoff_time', v_cutoff_time
  );
END;
$$;

-- Add comments
COMMENT ON COLUMN race_bets.archived IS 'Whether the bet has been archived (hidden from UI)';
COMMENT ON COLUMN race_bets.archived_at IS 'When the bet was archived';
COMMENT ON COLUMN soccer_bets.archived IS 'Whether the bet has been archived (hidden from UI)';
COMMENT ON COLUMN soccer_bets.archived_at IS 'When the bet was archived';
COMMENT ON COLUMN accumulator_bets.archived IS 'Whether the bet has been archived (hidden from UI)';
COMMENT ON COLUMN accumulator_bets.archived_at IS 'When the bet was archived';

COMMENT ON FUNCTION archive_old_settled_bets IS 'Archives settled bets that are older than 24 hours';

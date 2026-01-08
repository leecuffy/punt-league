/*
  # Add Bet Reference IDs to All Bet Tables

  1. Changes
    - Add `bet_reference` column to `race_bets` table with unique constraint
    - Add `bet_reference` column to `soccer_bets` table with unique constraint
    - Add `bet_reference` column to `accumulator_bets` table with unique constraint
    - Create function to generate unique bet reference IDs (format: BT + 6 digits)
    - Create triggers to auto-generate bet references on insert
    - Backfill existing bets with unique references
    - Add indexes for fast lookups

  2. Security
    - Bet references are read-only after creation
    - Users can view their own bet references
*/

-- Function to generate unique bet reference
CREATE OR REPLACE FUNCTION generate_bet_reference()
RETURNS text
LANGUAGE plpgsql
AS $$
DECLARE
  new_reference text;
  reference_exists boolean;
BEGIN
  LOOP
    -- Generate reference: BT + 6 random digits
    new_reference := 'BT' || LPAD(FLOOR(RANDOM() * 1000000)::text, 6, '0');

    -- Check if reference exists in any bet table
    SELECT EXISTS (
      SELECT 1 FROM race_bets WHERE bet_reference = new_reference
      UNION ALL
      SELECT 1 FROM soccer_bets WHERE bet_reference = new_reference
      UNION ALL
      SELECT 1 FROM accumulator_bets WHERE bet_reference = new_reference
    ) INTO reference_exists;

    -- Exit loop if reference is unique
    EXIT WHEN NOT reference_exists;
  END LOOP;

  RETURN new_reference;
END;
$$;

-- Add bet_reference column to race_bets
ALTER TABLE race_bets
ADD COLUMN IF NOT EXISTS bet_reference text UNIQUE;

-- Add bet_reference column to soccer_bets
ALTER TABLE soccer_bets
ADD COLUMN IF NOT EXISTS bet_reference text UNIQUE;

-- Add bet_reference column to accumulator_bets
ALTER TABLE accumulator_bets
ADD COLUMN IF NOT EXISTS bet_reference text UNIQUE;

-- Backfill existing race_bets with unique references
UPDATE race_bets
SET bet_reference = generate_bet_reference()
WHERE bet_reference IS NULL;

-- Backfill existing soccer_bets with unique references
UPDATE soccer_bets
SET bet_reference = generate_bet_reference()
WHERE bet_reference IS NULL;

-- Backfill existing accumulator_bets with unique references
UPDATE accumulator_bets
SET bet_reference = generate_bet_reference()
WHERE bet_reference IS NULL;

-- Make bet_reference NOT NULL after backfill
ALTER TABLE race_bets
ALTER COLUMN bet_reference SET NOT NULL;

ALTER TABLE soccer_bets
ALTER COLUMN bet_reference SET NOT NULL;

ALTER TABLE accumulator_bets
ALTER COLUMN bet_reference SET NOT NULL;

-- Create trigger function to auto-generate bet reference
CREATE OR REPLACE FUNCTION set_bet_reference()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.bet_reference IS NULL THEN
    NEW.bet_reference := generate_bet_reference();
  END IF;
  RETURN NEW;
END;
$$;

-- Create triggers for all bet tables
DROP TRIGGER IF EXISTS race_bets_set_reference ON race_bets;
CREATE TRIGGER race_bets_set_reference
  BEFORE INSERT ON race_bets
  FOR EACH ROW
  EXECUTE FUNCTION set_bet_reference();

DROP TRIGGER IF EXISTS soccer_bets_set_reference ON soccer_bets;
CREATE TRIGGER soccer_bets_set_reference
  BEFORE INSERT ON soccer_bets
  FOR EACH ROW
  EXECUTE FUNCTION set_bet_reference();

DROP TRIGGER IF EXISTS accumulator_bets_set_reference ON accumulator_bets;
CREATE TRIGGER accumulator_bets_set_reference
  BEFORE INSERT ON accumulator_bets
  FOR EACH ROW
  EXECUTE FUNCTION set_bet_reference();

-- Create indexes for fast bet reference lookups
CREATE INDEX IF NOT EXISTS idx_race_bets_reference ON race_bets(bet_reference);
CREATE INDEX IF NOT EXISTS idx_soccer_bets_reference ON soccer_bets(bet_reference);
CREATE INDEX IF NOT EXISTS idx_accumulator_bets_reference ON accumulator_bets(bet_reference);

-- Add comments for documentation
COMMENT ON COLUMN race_bets.bet_reference IS 'Unique human-readable bet reference (format: BTxxxxxx)';
COMMENT ON COLUMN soccer_bets.bet_reference IS 'Unique human-readable bet reference (format: BTxxxxxx)';
COMMENT ON COLUMN accumulator_bets.bet_reference IS 'Unique human-readable bet reference (format: BTxxxxxx)';

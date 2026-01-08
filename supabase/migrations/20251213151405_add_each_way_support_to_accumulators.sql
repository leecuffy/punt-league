/*
  # Add Each Way Support for Racing Accumulators

  ## Summary
  This migration adds each way betting support for horse racing accumulators.
  Each way means the bet covers both win and place outcomes.

  ## Changes
  1. Add `is_each_way` column to accumulator_bets table
  2. Add `is_each_way` column to accumulator_legs table  
  3. Add `place_odds` column to accumulator_legs for place portion calculation
  4. Add `is_each_way` column to multiple_bet_groups table

  ## Notes
  - Each way bets cost double (win portion + place portion)
  - Place odds are typically 1/4 or 1/5 of win odds depending on race type
  - For accumulators, each way creates two separate calculations
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'accumulator_bets' AND column_name = 'is_each_way'
  ) THEN
    ALTER TABLE accumulator_bets ADD COLUMN is_each_way boolean DEFAULT false NOT NULL;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'accumulator_legs' AND column_name = 'is_each_way'
  ) THEN
    ALTER TABLE accumulator_legs ADD COLUMN is_each_way boolean DEFAULT false NOT NULL;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'accumulator_legs' AND column_name = 'place_odds'
  ) THEN
    ALTER TABLE accumulator_legs ADD COLUMN place_odds numeric(10,2);
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'accumulator_legs' AND column_name = 'runner_id'
  ) THEN
    ALTER TABLE accumulator_legs ADD COLUMN runner_id uuid REFERENCES race_runners(id);
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'multiple_bet_groups' AND column_name = 'is_each_way'
  ) THEN
    ALTER TABLE multiple_bet_groups ADD COLUMN is_each_way boolean DEFAULT false NOT NULL;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_accumulator_legs_runner_id ON accumulator_legs(runner_id);
CREATE INDEX IF NOT EXISTS idx_accumulator_bets_each_way ON accumulator_bets(is_each_way) WHERE is_each_way = true;

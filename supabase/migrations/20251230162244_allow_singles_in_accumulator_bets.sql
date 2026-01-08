/*
  # Allow Singles Bets in Accumulator System

  ## Problem
  The `accumulator_bets` table has a leg_count check constraint requiring at least 2 legs,
  but the multiple bets system now allows singles (1 leg) to be placed.
  This causes a constraint violation when users try to place singles bets.

  ## Changes
  - Drop the existing `accumulator_bets_leg_count_check` constraint
  - Add a new constraint allowing leg_count >= 1 (instead of >= 2)

  ## Impact
  Users will now be able to place singles bets through the multiple bets system without
  encountering database constraint violations. The accumulator_bets table will support
  both single bets (1 leg) and accumulator bets (2-20 legs).
*/

-- Drop the existing constraint that requires at least 2 legs
ALTER TABLE accumulator_bets
DROP CONSTRAINT accumulator_bets_leg_count_check;

-- Add the new constraint allowing singles (1 leg) and accumulators (2-20 legs)
ALTER TABLE accumulator_bets
ADD CONSTRAINT accumulator_bets_leg_count_check
CHECK (leg_count >= 1 AND leg_count <= 20);

/*
  # Fix Accumulator Legs Insert Policy

  1. Changes
    - Update the INSERT policy for accumulator_legs to avoid race conditions
    - Allow insertion if the accumulator_id references a valid accumulator owned by the user
    - Use a simpler check that doesn't cause race conditions

  2. Security
    - Still validates ownership through accumulator_bets table
    - Only allows inserting legs for user's own accumulators
*/

-- Drop existing insert policy
DROP POLICY IF EXISTS "Users can insert legs for own accumulators" ON accumulator_legs;

-- Create improved insert policy that avoids race conditions
CREATE POLICY "Users can insert legs for own accumulators"
  ON accumulator_legs FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM accumulator_bets
      WHERE accumulator_bets.id = accumulator_legs.accumulator_id
        AND accumulator_bets.user_id = auth.uid()
    )
  );

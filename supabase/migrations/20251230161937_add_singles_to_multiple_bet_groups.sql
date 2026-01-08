/*
  # Add 'singles' to Multiple Bet Groups Constraint

  ## Problem
  The `multiple_bet_groups` table has a check constraint that doesn't include 'singles',
  but the frontend allows users to select singles as a multiple bet type.

  ## Changes
  - Drop the existing check constraint on `bet_type_name`
  - Add a new check constraint that includes 'singles' in the allowed values

  ## Impact
  Users will now be able to place singles bets through the multiple bets system.
*/

-- Drop the existing constraint
ALTER TABLE multiple_bet_groups
DROP CONSTRAINT IF EXISTS multiple_bet_groups_bet_type_name_check;

-- Add the new constraint with 'singles' included
ALTER TABLE multiple_bet_groups
ADD CONSTRAINT multiple_bet_groups_bet_type_name_check
CHECK (bet_type_name IN (
  'singles', 'accumulator', 'doubles', 'trebles', '4fold', '5fold', '6fold',
  'trixie', 'patent', 'yankee', 'canadian', 'heinz', 'super_heinz',
  'lucky15', 'lucky31', 'lucky63'
));

/*
  # Enable Realtime Updates for Accumulator Legs

  1. Changes
    - Enable realtime publication for accumulator_legs table
    - Allows instant UI updates when individual legs settle
    - Users see tick/cross indicators appear in real-time
  
  2. Security
    - Realtime respects existing RLS policies
    - Users only receive updates for their own bets
*/

-- Enable realtime for accumulator_legs table
ALTER PUBLICATION supabase_realtime ADD TABLE accumulator_legs;

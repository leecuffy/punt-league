/*
  # Fix Leaderboards Foreign Key

  ## Changes
  - Drop the existing leaderboards table
  - Recreate it with proper foreign key to user_profiles
  - This fixes the relationship error when querying leaderboards with user profiles

  ## Important Notes
  - This will clear existing leaderboard data
  - RLS policies remain the same
*/

-- Drop existing leaderboards table
DROP TABLE IF EXISTS leaderboards CASCADE;

-- Recreate leaderboards table with proper foreign key
CREATE TABLE leaderboards (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES user_profiles(id) ON DELETE CASCADE,
  period text NOT NULL,
  total_profit numeric DEFAULT 0,
  total_bets integer DEFAULT 0,
  win_rate numeric DEFAULT 0,
  rank integer,
  updated_at timestamptz DEFAULT now(),
  UNIQUE(user_id, period)
);

ALTER TABLE leaderboards ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view leaderboards"
  ON leaderboards FOR SELECT
  TO authenticated
  USING (true);
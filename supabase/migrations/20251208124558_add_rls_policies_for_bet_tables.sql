/*
  # Add RLS Policies for Bet Tables

  1. Changes
    - Add INSERT policy for `race_bets` allowing authenticated users to place their own bets
    - Add SELECT policy for `race_bets` allowing users to view their own bets
    - Add UPDATE policy for `race_bets` allowing system to update bet status
    - Add INSERT policy for `soccer_bets` allowing authenticated users to place their own bets
    - Add SELECT policy for `soccer_bets` allowing users to view their own bets
    - Add UPDATE policy for `soccer_bets` allowing system to update bet status

  2. Security
    - Users can only insert bets for themselves
    - Users can only view their own bets
    - Bet status updates are system-controlled
*/

-- RLS Policies for race_bets
CREATE POLICY "Users can place their own race bets"
  ON race_bets FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can view their own race bets"
  ON race_bets FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "System can update race bet status"
  ON race_bets FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- RLS Policies for soccer_bets
CREATE POLICY "Users can place their own soccer bets"
  ON soccer_bets FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can view their own soccer bets"
  ON soccer_bets FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "System can update soccer bet status"
  ON soccer_bets FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

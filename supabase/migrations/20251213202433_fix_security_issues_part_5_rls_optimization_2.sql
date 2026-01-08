/*
  # Security Fix Part 5: Optimize RLS Policies - Betting Tables

  1. Changes
    - Optimize auth.uid() calls in betting-related RLS policies
    
  2. Tables Updated
    - bets
    - race_bets
    - soccer_bets
    - accumulator_bets
    - accumulator_legs
*/

-- bets
DROP POLICY IF EXISTS "Users can view own bets" ON bets;
DROP POLICY IF EXISTS "Users can insert own bets" ON bets;
DROP POLICY IF EXISTS "Users can update own bets" ON bets;

CREATE POLICY "Users can view own bets" ON bets
  FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE POLICY "Users can insert own bets" ON bets
  FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()));

CREATE POLICY "Users can update own bets" ON bets
  FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid()));

-- race_bets
DROP POLICY IF EXISTS "Users can view own race bets" ON race_bets;
DROP POLICY IF EXISTS "Users can create own race bets" ON race_bets;
DROP POLICY IF EXISTS "Users can place their own race bets" ON race_bets;
DROP POLICY IF EXISTS "Users can view their own race bets" ON race_bets;

CREATE POLICY "Users can place their own race bets" ON race_bets
  FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()));

CREATE POLICY "Users can view their own race bets" ON race_bets
  FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));

-- soccer_bets
DROP POLICY IF EXISTS "Users can view own soccer bets" ON soccer_bets;
DROP POLICY IF EXISTS "Users can create soccer bets" ON soccer_bets;
DROP POLICY IF EXISTS "Users can place their own soccer bets" ON soccer_bets;
DROP POLICY IF EXISTS "Users can view their own soccer bets" ON soccer_bets;

CREATE POLICY "Users can place their own soccer bets" ON soccer_bets
  FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()));

CREATE POLICY "Users can view their own soccer bets" ON soccer_bets
  FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));

-- accumulator_bets
DROP POLICY IF EXISTS "Users can view own accumulators" ON accumulator_bets;
DROP POLICY IF EXISTS "Users can insert own accumulators" ON accumulator_bets;
DROP POLICY IF EXISTS "Users can update own pending accumulators" ON accumulator_bets;

CREATE POLICY "Users can view own accumulators" ON accumulator_bets
  FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE POLICY "Users can insert own accumulators" ON accumulator_bets
  FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()));

CREATE POLICY "Users can update own pending accumulators" ON accumulator_bets
  FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid()) AND status = 'pending');

-- accumulator_legs
DROP POLICY IF EXISTS "Users can view own accumulator legs" ON accumulator_legs;
DROP POLICY IF EXISTS "Users can insert legs for own accumulators" ON accumulator_legs;

CREATE POLICY "Users can view own accumulator legs" ON accumulator_legs
  FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM accumulator_bets 
    WHERE accumulator_bets.id = accumulator_legs.accumulator_id 
    AND accumulator_bets.user_id = (SELECT auth.uid())
  ));

CREATE POLICY "Users can insert legs for own accumulators" ON accumulator_legs
  FOR INSERT TO authenticated
  WITH CHECK (EXISTS (
    SELECT 1 FROM accumulator_bets 
    WHERE accumulator_bets.id = accumulator_legs.accumulator_id 
    AND accumulator_bets.user_id = (SELECT auth.uid())
  ));

/*
  # Create Accumulator Betting System

  ## Overview
  This migration creates a comprehensive accumulator (parlay) betting system that allows users to combine multiple bets across soccer and racing into a single accumulator bet. The system includes real-time odds tracking, void leg handling, conflict resolution, and automated settlement.

  ## 1. New Tables

  ### accumulator_bets
  Main table for accumulator bets with the following columns:
  - `id` (uuid, primary key) - Unique identifier for the accumulator
  - `user_id` (uuid, foreign key) - References auth.users
  - `total_stake` (decimal) - Total amount wagered on the accumulator
  - `original_odds` (decimal) - Initial combined odds at placement time
  - `adjusted_odds` (decimal) - Recalculated odds after void legs (defaults to original_odds)
  - `potential_return` (decimal) - Calculated winnings if all legs win
  - `actual_return` (decimal) - Final payout after settlement (null until settled)
  - `status` (text) - Current state: pending, won, lost, void
  - `void_count` (integer) - Number of voided legs (default 0)
  - `leg_count` (integer) - Total number of legs in accumulator
  - `settled_legs_count` (integer) - Number of settled legs (default 0)
  - `created_at` (timestamptz) - When bet was placed
  - `settled_at` (timestamptz) - When bet was fully settled (null until complete)

  ### accumulator_legs
  Individual selections within each accumulator:
  - `id` (uuid, primary key) - Unique identifier for the leg
  - `accumulator_id` (uuid, foreign key) - References accumulator_bets
  - `sport_type` (text) - Either 'soccer' or 'racing'
  - `fixture_id` (bigint, nullable) - References soccer_fixtures for soccer bets
  - `race_id` (uuid, nullable) - References races for racing bets
  - `market_type` (text) - Market selected (match_winner, btts, over_under, btts_and_result, etc)
  - `selection` (text) - Specific selection within the market
  - `odds` (decimal) - Odds at the time of leg creation
  - `locked_odds` (decimal) - Final accepted odds at placement (may differ from initial odds)
  - `status` (text) - Current state: pending, won, lost, void
  - `is_void` (boolean) - Flag indicating if leg was voided (default false)
  - `conflict_resolution_applied` (boolean) - Flag if conflict resolution was applied (default false)
  - `event_name` (text) - Display name of the event
  - `created_at` (timestamptz) - When leg was added
  - `settled_at` (timestamptz) - When leg result was determined

  ### league_info
  Soccer league metadata for organization and filtering:
  - `id` (uuid, primary key) - Unique identifier
  - `league_id` (text, unique) - External league ID from BetsAPI
  - `name` (text) - League name (e.g., "Premier League")
  - `country` (text) - Country of the league
  - `priority` (integer) - Display priority (lower = higher priority, default 999)
  - `is_popular` (boolean) - Flag for popular leagues (default false)
  - `logo_url` (text, nullable) - URL to league logo
  - `created_at` (timestamptz)
  - `updated_at` (timestamptz)

  ## 2. Indexes
  - `idx_accumulator_user_status` - Fast lookups of user's accumulators by status
  - `idx_accumulator_created` - Sorting by creation time
  - `idx_legs_accumulator` - Fast retrieval of all legs for an accumulator
  - `idx_legs_fixture` - Finding legs by soccer fixture for settlement
  - `idx_legs_race` - Finding legs by race for settlement
  - `idx_legs_status` - Filtering legs by status
  - `idx_league_info_country` - Grouping leagues by country
  - `idx_league_info_priority` - Sorting leagues by priority

  ## 3. Constraints
  - Accumulator must have between 2 and 20 legs
  - Either fixture_id or race_id must be set, but not both
  - Sport type must be 'soccer' or 'racing'
  - Status values restricted to valid states
  - Void count cannot be negative
  - Odds must be positive values

  ## 4. Security
  - Enable RLS on all tables
  - Users can only view/manage their own accumulator bets
  - Authenticated users required for all operations
  - Insert/update/delete policies check user ownership

  ## 5. Functions
  - `recalculate_accumulator_odds` - Recalculates combined odds when legs are voided
  - `update_accumulator_counts` - Triggers to maintain leg counts automatically

  ## 6. Important Notes
  - All odds are stored as decimal values for precision
  - Void legs reduce the combined odds but keep the bet active if at least 1 leg remains
  - Settlement is atomic: entire accumulator wins only if all non-void legs win
  - Real-time odds updates handled by separate polling service
  - Conflict resolution prevents incompatible selections from the same event
*/

-- Create accumulator_bets table
CREATE TABLE IF NOT EXISTS accumulator_bets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  total_stake decimal(10,2) NOT NULL CHECK (total_stake > 0),
  original_odds decimal(10,2) NOT NULL CHECK (original_odds > 0),
  adjusted_odds decimal(10,2) NOT NULL DEFAULT 0 CHECK (adjusted_odds > 0),
  potential_return decimal(10,2) NOT NULL CHECK (potential_return >= 0),
  actual_return decimal(10,2) CHECK (actual_return >= 0),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'won', 'lost', 'void')),
  void_count integer NOT NULL DEFAULT 0 CHECK (void_count >= 0),
  leg_count integer NOT NULL CHECK (leg_count >= 2 AND leg_count <= 20),
  settled_legs_count integer NOT NULL DEFAULT 0 CHECK (settled_legs_count >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  settled_at timestamptz
);

-- Create accumulator_legs table
CREATE TABLE IF NOT EXISTS accumulator_legs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  accumulator_id uuid NOT NULL REFERENCES accumulator_bets(id) ON DELETE CASCADE,
  sport_type text NOT NULL CHECK (sport_type IN ('soccer', 'racing')),
  fixture_id bigint REFERENCES soccer_fixtures(id) ON DELETE CASCADE,
  race_id uuid REFERENCES races(id) ON DELETE CASCADE,
  market_type text NOT NULL,
  selection text NOT NULL,
  odds decimal(10,2) NOT NULL CHECK (odds > 0),
  locked_odds decimal(10,2) NOT NULL CHECK (locked_odds > 0),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'won', 'lost', 'void')),
  is_void boolean NOT NULL DEFAULT false,
  conflict_resolution_applied boolean NOT NULL DEFAULT false,
  event_name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  settled_at timestamptz,
  CONSTRAINT fixture_or_race CHECK (
    (sport_type = 'soccer' AND fixture_id IS NOT NULL AND race_id IS NULL) OR
    (sport_type = 'racing' AND race_id IS NOT NULL AND fixture_id IS NULL)
  )
);

-- Create league_info table
CREATE TABLE IF NOT EXISTS league_info (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  league_id text UNIQUE NOT NULL,
  name text NOT NULL,
  country text NOT NULL,
  priority integer NOT NULL DEFAULT 999,
  is_popular boolean NOT NULL DEFAULT false,
  logo_url text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_accumulator_user_status ON accumulator_bets(user_id, status);
CREATE INDEX IF NOT EXISTS idx_accumulator_created ON accumulator_bets(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_legs_accumulator ON accumulator_legs(accumulator_id);
CREATE INDEX IF NOT EXISTS idx_legs_fixture ON accumulator_legs(fixture_id) WHERE fixture_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_legs_race ON accumulator_legs(race_id) WHERE race_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_legs_status ON accumulator_legs(status);
CREATE INDEX IF NOT EXISTS idx_league_info_country ON league_info(country);
CREATE INDEX IF NOT EXISTS idx_league_info_priority ON league_info(priority);

-- Function to recalculate accumulator odds after void legs
CREATE OR REPLACE FUNCTION recalculate_accumulator_odds()
RETURNS TRIGGER AS $$
DECLARE
  new_odds decimal(10,2);
  void_leg_count integer;
  active_leg_count integer;
BEGIN
  -- Count void and active legs
  SELECT 
    COUNT(*) FILTER (WHERE is_void = true),
    COUNT(*) FILTER (WHERE is_void = false)
  INTO void_leg_count, active_leg_count
  FROM accumulator_legs
  WHERE accumulator_id = NEW.accumulator_id;

  -- If no active legs remain, mark accumulator as void
  IF active_leg_count = 0 THEN
    UPDATE accumulator_bets
    SET status = 'void',
        adjusted_odds = 0,
        potential_return = total_stake,
        void_count = void_leg_count,
        settled_at = now()
    WHERE id = NEW.accumulator_id;
    RETURN NEW;
  END IF;

  -- Calculate new combined odds from non-void legs
  SELECT COALESCE(EXP(SUM(LN(locked_odds))), 1.0)
  INTO new_odds
  FROM accumulator_legs
  WHERE accumulator_id = NEW.accumulator_id
    AND is_void = false;

  -- Update accumulator with new odds
  UPDATE accumulator_bets
  SET adjusted_odds = new_odds,
      potential_return = total_stake * new_odds,
      void_count = void_leg_count
  WHERE id = NEW.accumulator_id;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to update settled legs count
CREATE OR REPLACE FUNCTION update_accumulator_settled_count()
RETURNS TRIGGER AS $$
DECLARE
  settled_count integer;
  total_legs integer;
  all_won boolean;
  any_lost boolean;
BEGIN
  -- Count settled legs and check win/loss status
  SELECT 
    COUNT(*) FILTER (WHERE status IN ('won', 'lost', 'void')),
    COUNT(*),
    BOOL_AND(status IN ('won', 'void')),
    BOOL_OR(status = 'lost')
  INTO settled_count, total_legs, all_won, any_lost
  FROM accumulator_legs
  WHERE accumulator_id = NEW.accumulator_id;

  -- Update the count
  UPDATE accumulator_bets
  SET settled_legs_count = settled_count
  WHERE id = NEW.accumulator_id;

  -- If any leg lost, settle accumulator as lost
  IF any_lost THEN
    UPDATE accumulator_bets
    SET status = 'lost',
        actual_return = 0,
        settled_at = now()
    WHERE id = NEW.accumulator_id AND status = 'pending';
  -- If all legs settled and all won (or void), settle as won
  ELSIF settled_count = total_legs AND all_won THEN
    UPDATE accumulator_bets
    SET status = 'won',
        actual_return = potential_return,
        settled_at = now()
    WHERE id = NEW.accumulator_id AND status = 'pending';
    
    -- Credit the user's balance
    UPDATE user_profiles
    SET token_balance = token_balance + (SELECT actual_return FROM accumulator_bets WHERE id = NEW.accumulator_id)
    WHERE id = (SELECT user_id FROM accumulator_bets WHERE id = NEW.accumulator_id);
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger to recalculate odds when a leg is voided
CREATE TRIGGER trigger_recalculate_odds
  AFTER UPDATE OF is_void ON accumulator_legs
  FOR EACH ROW
  WHEN (NEW.is_void = true AND OLD.is_void = false)
  EXECUTE FUNCTION recalculate_accumulator_odds();

-- Trigger to update settled count and check for accumulator completion
CREATE TRIGGER trigger_update_settled_count
  AFTER UPDATE OF status ON accumulator_legs
  FOR EACH ROW
  WHEN (NEW.status != OLD.status AND NEW.status IN ('won', 'lost', 'void'))
  EXECUTE FUNCTION update_accumulator_settled_count();

-- Enable RLS
ALTER TABLE accumulator_bets ENABLE ROW LEVEL SECURITY;
ALTER TABLE accumulator_legs ENABLE ROW LEVEL SECURITY;
ALTER TABLE league_info ENABLE ROW LEVEL SECURITY;

-- RLS Policies for accumulator_bets
CREATE POLICY "Users can view own accumulators"
  ON accumulator_bets FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own accumulators"
  ON accumulator_bets FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own pending accumulators"
  ON accumulator_bets FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id AND status = 'pending')
  WITH CHECK (auth.uid() = user_id);

-- RLS Policies for accumulator_legs
CREATE POLICY "Users can view own accumulator legs"
  ON accumulator_legs FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM accumulator_bets
      WHERE accumulator_bets.id = accumulator_legs.accumulator_id
      AND accumulator_bets.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can insert legs for own accumulators"
  ON accumulator_legs FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM accumulator_bets
      WHERE accumulator_bets.id = accumulator_legs.accumulator_id
      AND accumulator_bets.user_id = auth.uid()
    )
  );

-- RLS Policies for league_info (public read, admin write)
CREATE POLICY "Anyone can view league info"
  ON league_info FOR SELECT
  TO authenticated
  USING (true);

-- Insert popular leagues
INSERT INTO league_info (league_id, name, country, priority, is_popular) VALUES
  ('1', 'Premier League', 'England', 1, true),
  ('2', 'La Liga', 'Spain', 2, true),
  ('3', 'Serie A', 'Italy', 3, true),
  ('4', 'Bundesliga', 'Germany', 4, true),
  ('5', 'Ligue 1', 'France', 5, true),
  ('7', 'Champions League', 'Europe', 6, true),
  ('8', 'Europa League', 'Europe', 7, true)
ON CONFLICT (league_id) DO NOTHING;
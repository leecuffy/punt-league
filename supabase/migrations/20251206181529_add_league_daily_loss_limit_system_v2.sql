/*
  # League Daily Loss Limit System

  ## Overview
  Implements a rolling daily loss limit system where:
  - League creators set a daily loss cap (e.g., 100 tokens)
  - Players can lose up to: current wallet balance + daily cap
  - Example: If daily cap is 100 and player has 150 tokens, they can lose up to 250 on that day
  - If they lose everything and go back to 0, next day they can lose 100 (the daily cap)
  - Bets beyond the limit still get placed but don't count towards league standings

  ## Changes

  1. **Rename league field**
     - Rename `max_tokens_per_day` to `daily_loss_cap` for clarity
     - Represents the maximum tokens a player can lose per day in the league

  2. **Update Betting Tables**
     - Add `league_id` to `race_bets` (if not exists)
     - Add `counts_for_league` boolean to `race_bets`
     - Add `counts_for_league` boolean to `soccer_bets`
     - Default: true (automatically calculated on bet placement)

  3. **New Table: league_daily_loss_tracking**
     - Tracks how much each player has lost today in each league
     - Resets daily at midnight
     - Fields:
       - `user_id`: The player
       - `league_id`: The league
       - `tracking_date`: The date being tracked
       - `total_losses_today`: Running total of net losses today
       - `starting_balance`: Wallet balance at start of day

  4. **Functions**
     - `calculate_daily_loss_limit()`: Returns the current daily loss limit for a user in a league
     - `check_bet_counts_for_league()`: Determines if a new bet should count towards the league
     - `update_league_loss_tracking()`: Updates tracking when bets are placed/settled

  ## Security
  - RLS enabled on all new tables
  - Users can only view their own tracking data
  - League members can view aggregate stats (future feature)
*/

-- Rename the field to be clearer about its purpose
ALTER TABLE leagues RENAME COLUMN max_tokens_per_day TO daily_loss_cap;

COMMENT ON COLUMN leagues.daily_loss_cap IS 'Maximum tokens a player can lose per day in this league. Players can risk up to their wallet balance + this cap.';

-- Add league_id to race_bets if it doesn't exist
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'race_bets' AND column_name = 'league_id'
  ) THEN
    ALTER TABLE race_bets 
    ADD COLUMN league_id uuid REFERENCES leagues(id) ON DELETE SET NULL;
    
    CREATE INDEX IF NOT EXISTS idx_race_bets_league_id ON race_bets(league_id);
  END IF;
END $$;

-- Add counts_for_league flag to race_bets
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'race_bets' AND column_name = 'counts_for_league'
  ) THEN
    ALTER TABLE race_bets 
    ADD COLUMN counts_for_league boolean NOT NULL DEFAULT true;
  END IF;
END $$;

COMMENT ON COLUMN race_bets.counts_for_league IS 'Whether this bet counts towards league standings. False if placed when over daily loss limit.';

-- Add counts_for_league flag to soccer_bets
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'soccer_bets' AND column_name = 'counts_for_league'
  ) THEN
    ALTER TABLE soccer_bets 
    ADD COLUMN counts_for_league boolean NOT NULL DEFAULT true;
  END IF;
END $$;

COMMENT ON COLUMN soccer_bets.counts_for_league IS 'Whether this bet counts towards league standings. False if placed when over daily loss limit.';

-- Create daily loss tracking table
CREATE TABLE IF NOT EXISTS league_daily_loss_tracking (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  league_id uuid NOT NULL REFERENCES leagues(id) ON DELETE CASCADE,
  tracking_date date NOT NULL DEFAULT CURRENT_DATE,
  total_losses_today numeric NOT NULL DEFAULT 0,
  starting_balance integer NOT NULL DEFAULT 0,
  last_updated timestamptz DEFAULT now(),
  
  -- One record per user per league per day
  UNIQUE(user_id, league_id, tracking_date)
);

-- Enable RLS
ALTER TABLE league_daily_loss_tracking ENABLE ROW LEVEL SECURITY;

-- RLS Policies for league_daily_loss_tracking
CREATE POLICY "Users can view own loss tracking"
  ON league_daily_loss_tracking
  FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own loss tracking"
  ON league_daily_loss_tracking
  FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own loss tracking"
  ON league_daily_loss_tracking
  FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Function to get current daily loss limit for a user in a league
CREATE OR REPLACE FUNCTION get_daily_loss_limit(
  p_user_id uuid,
  p_league_id uuid
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_daily_cap integer;
  v_wallet_balance integer;
  v_total_limit integer;
BEGIN
  -- Get the league's daily loss cap
  SELECT daily_loss_cap INTO v_daily_cap
  FROM leagues
  WHERE id = p_league_id;
  
  -- If league has no cap, return null (unlimited)
  IF v_daily_cap IS NULL THEN
    RETURN NULL;
  END IF;
  
  -- Get user's current wallet balance
  SELECT token_balance INTO v_wallet_balance
  FROM user_wallets
  WHERE user_id = p_user_id;
  
  -- If no wallet record, return just the daily cap
  IF v_wallet_balance IS NULL THEN
    RETURN v_daily_cap;
  END IF;
  
  -- Total limit = wallet balance + daily cap
  v_total_limit := v_wallet_balance + v_daily_cap;
  
  RETURN v_total_limit;
END;
$$;

-- Function to check if a bet should count for the league
CREATE OR REPLACE FUNCTION check_bet_counts_for_league(
  p_user_id uuid,
  p_league_id uuid,
  p_stake integer
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_daily_limit integer;
  v_losses_today numeric;
  v_tracking_record RECORD;
BEGIN
  -- If no league_id, it always counts
  IF p_league_id IS NULL THEN
    RETURN true;
  END IF;
  
  -- Get the daily loss limit
  v_daily_limit := get_daily_loss_limit(p_user_id, p_league_id);
  
  -- If no limit set, always counts
  IF v_daily_limit IS NULL THEN
    RETURN true;
  END IF;
  
  -- Get today's losses for this user in this league
  SELECT * INTO v_tracking_record
  FROM league_daily_loss_tracking
  WHERE user_id = p_user_id
    AND league_id = p_league_id
    AND tracking_date = CURRENT_DATE;
  
  -- If no tracking record yet, this is first bet of the day - always counts
  IF v_tracking_record IS NULL THEN
    RETURN true;
  END IF;
  
  v_losses_today := COALESCE(v_tracking_record.total_losses_today, 0);
  
  -- Check if adding this stake would exceed the limit
  -- If current losses + new stake <= limit, it counts
  IF (v_losses_today + p_stake) <= v_daily_limit THEN
    RETURN true;
  ELSE
    RETURN false;
  END IF;
END;
$$;

-- Function to initialize or update loss tracking when a bet is placed
CREATE OR REPLACE FUNCTION update_league_loss_tracking_on_bet()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_wallet_balance integer;
  v_stake integer;
BEGIN
  -- Only process if there's a league_id
  IF NEW.league_id IS NULL THEN
    RETURN NEW;
  END IF;
  
  -- Get the stake from the appropriate column
  IF TG_TABLE_NAME = 'race_bets' THEN
    v_stake := NEW.stake_tokens;
  ELSIF TG_TABLE_NAME = 'soccer_bets' THEN
    v_stake := NEW.stake;
  ELSE
    RETURN NEW;
  END IF;
  
  -- Get current wallet balance
  SELECT token_balance INTO v_wallet_balance
  FROM user_wallets
  WHERE user_id = NEW.user_id;
  
  -- Insert or update tracking record
  INSERT INTO league_daily_loss_tracking (
    user_id,
    league_id,
    tracking_date,
    total_losses_today,
    starting_balance,
    last_updated
  )
  VALUES (
    NEW.user_id,
    NEW.league_id,
    CURRENT_DATE,
    v_stake, -- Initial loss is just the stake
    COALESCE(v_wallet_balance, 0),
    now()
  )
  ON CONFLICT (user_id, league_id, tracking_date)
  DO UPDATE SET
    total_losses_today = league_daily_loss_tracking.total_losses_today + v_stake,
    last_updated = now();
  
  RETURN NEW;
END;
$$;

-- Function to adjust loss tracking when a bet is settled
CREATE OR REPLACE FUNCTION adjust_league_loss_tracking_on_settlement()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_stake integer;
  v_return integer;
  v_net_result numeric;
BEGIN
  -- Only process if status changed to won/lost and there's a league_id
  IF NEW.status = OLD.status OR NEW.league_id IS NULL THEN
    RETURN NEW;
  END IF;
  
  -- Only process won bets (losses are already counted on placement)
  IF NEW.status != 'won' THEN
    RETURN NEW;
  END IF;
  
  -- Get the stake and return from the appropriate columns
  IF TG_TABLE_NAME = 'race_bets' THEN
    v_stake := NEW.stake_tokens;
    v_return := COALESCE(NEW.return_tokens, 0);
  ELSIF TG_TABLE_NAME = 'soccer_bets' THEN
    v_stake := NEW.stake;
    v_return := COALESCE(NEW.potential_return, 0);
  ELSE
    RETURN NEW;
  END IF;
  
  -- Calculate net result (negative = loss, positive = win)
  -- For a win, we get back more than we staked, so we subtract the difference
  v_net_result := v_stake - v_return;
  
  -- Update the tracking record to reflect the win
  UPDATE league_daily_loss_tracking
  SET 
    total_losses_today = GREATEST(total_losses_today + v_net_result, 0),
    last_updated = now()
  WHERE user_id = NEW.user_id
    AND league_id = NEW.league_id
    AND tracking_date = CURRENT_DATE;
  
  RETURN NEW;
END;
$$;

-- Trigger for race_bets when bet is placed
DROP TRIGGER IF EXISTS race_bet_placed_update_tracking ON race_bets;
CREATE TRIGGER race_bet_placed_update_tracking
  AFTER INSERT ON race_bets
  FOR EACH ROW
  EXECUTE FUNCTION update_league_loss_tracking_on_bet();

-- Trigger for soccer_bets when bet is placed
DROP TRIGGER IF EXISTS soccer_bet_placed_update_tracking ON soccer_bets;
CREATE TRIGGER soccer_bet_placed_update_tracking
  AFTER INSERT ON soccer_bets
  FOR EACH ROW
  EXECUTE FUNCTION update_league_loss_tracking_on_bet();

-- Trigger for race_bets when bet is settled
DROP TRIGGER IF EXISTS race_bet_settled_adjust_tracking ON race_bets;
CREATE TRIGGER race_bet_settled_adjust_tracking
  AFTER UPDATE ON race_bets
  FOR EACH ROW
  WHEN (NEW.status IS DISTINCT FROM OLD.status)
  EXECUTE FUNCTION adjust_league_loss_tracking_on_settlement();

-- Trigger for soccer_bets when bet is settled
DROP TRIGGER IF EXISTS soccer_bet_settled_adjust_tracking ON soccer_bets;
CREATE TRIGGER soccer_bet_settled_adjust_tracking
  AFTER UPDATE ON soccer_bets
  FOR EACH ROW
  WHEN (NEW.status IS DISTINCT FROM OLD.status)
  EXECUTE FUNCTION adjust_league_loss_tracking_on_settlement();

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_league_loss_tracking_user_league_date 
  ON league_daily_loss_tracking(user_id, league_id, tracking_date);

CREATE INDEX IF NOT EXISTS idx_race_bets_counts_for_league 
  ON race_bets(counts_for_league, league_id) 
  WHERE counts_for_league = true;

CREATE INDEX IF NOT EXISTS idx_soccer_bets_counts_for_league 
  ON soccer_bets(counts_for_league, league_id) 
  WHERE counts_for_league = true;

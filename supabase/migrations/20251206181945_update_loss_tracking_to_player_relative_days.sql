/*
  # Update Loss Tracking to Player-Relative Days

  ## Overview
  Changes the daily loss tracking from calendar days to player-relative days.
  Each player's "Day 1" starts when they join the league.

  ## Example
  - Player A joins Monday → Monday is their Day 1
  - Player B joins Wednesday → Wednesday is their Day 1
  - On Friday:
    - Player A is on Day 5
    - Player B is on Day 3

  ## Changes
  1. Add `league_day_number` to track which day the player is on (1, 2, 3, etc.)
  2. Add function to calculate current day number for a player
  3. Update all functions to use league day number instead of calendar date
  4. Keep `tracking_date` for audit purposes
*/

-- Add league_day_number to tracking table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'league_daily_loss_tracking' 
    AND column_name = 'league_day_number'
  ) THEN
    ALTER TABLE league_daily_loss_tracking 
    ADD COLUMN league_day_number integer NOT NULL DEFAULT 1;
  END IF;
END $$;

COMMENT ON COLUMN league_daily_loss_tracking.league_day_number IS 'The day number since the player joined this league. Day 1 = join date, Day 2 = next day, etc.';

-- Update unique constraint to use day number instead of calendar date
ALTER TABLE league_daily_loss_tracking 
  DROP CONSTRAINT IF EXISTS league_daily_loss_tracking_user_id_league_id_tracking_date_key;

-- Add new unique constraint
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname = 'league_daily_loss_tracking_user_league_day_unique'
  ) THEN
    ALTER TABLE league_daily_loss_tracking
    ADD CONSTRAINT league_daily_loss_tracking_user_league_day_unique 
    UNIQUE(user_id, league_id, league_day_number);
  END IF;
END $$;

-- Function to calculate which day number a player is on in a league
CREATE OR REPLACE FUNCTION get_player_league_day_number(
  p_user_id uuid,
  p_league_id uuid
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_join_date timestamptz;
  v_days_since_join integer;
BEGIN
  -- Get when the player joined this league
  SELECT joined_at INTO v_join_date
  FROM league_members
  WHERE user_id = p_user_id
    AND league_id = p_league_id;
  
  -- If not a member, return 0
  IF v_join_date IS NULL THEN
    RETURN 0;
  END IF;
  
  -- Calculate days since joining (counting join day as day 1)
  v_days_since_join := EXTRACT(DAY FROM (now() - v_join_date))::integer + 1;
  
  RETURN GREATEST(v_days_since_join, 1);
END;
$$;

-- Updated function to get daily loss limit (now uses player day number)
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

-- Updated function to check if bet counts (uses player day number)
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
  v_current_day integer;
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
  
  -- Get player's current day number in this league
  v_current_day := get_player_league_day_number(p_user_id, p_league_id);
  
  -- Get today's losses for this user in this league
  SELECT * INTO v_tracking_record
  FROM league_daily_loss_tracking
  WHERE user_id = p_user_id
    AND league_id = p_league_id
    AND league_day_number = v_current_day;
  
  -- If no tracking record yet, this is first bet of the day - always counts
  IF v_tracking_record IS NULL THEN
    RETURN true;
  END IF;
  
  v_losses_today := COALESCE(v_tracking_record.total_losses_today, 0);
  
  -- Check if adding this stake would exceed the limit
  IF (v_losses_today + p_stake) <= v_daily_limit THEN
    RETURN true;
  ELSE
    RETURN false;
  END IF;
END;
$$;

-- Updated function to track losses (uses player day number)
CREATE OR REPLACE FUNCTION update_league_loss_tracking_on_bet()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_wallet_balance integer;
  v_stake integer;
  v_current_day integer;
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
  
  -- Get player's current day number
  v_current_day := get_player_league_day_number(NEW.user_id, NEW.league_id);
  
  -- If not a league member yet, skip tracking
  IF v_current_day = 0 THEN
    RETURN NEW;
  END IF;
  
  -- Insert or update tracking record for this day
  INSERT INTO league_daily_loss_tracking (
    user_id,
    league_id,
    league_day_number,
    tracking_date,
    total_losses_today,
    starting_balance,
    last_updated
  )
  VALUES (
    NEW.user_id,
    NEW.league_id,
    v_current_day,
    CURRENT_DATE,
    v_stake,
    COALESCE(v_wallet_balance, 0),
    now()
  )
  ON CONFLICT (user_id, league_id, league_day_number)
  DO UPDATE SET
    total_losses_today = league_daily_loss_tracking.total_losses_today + v_stake,
    last_updated = now();
  
  RETURN NEW;
END;
$$;

-- Updated function to adjust losses when bet settles (uses player day number)
CREATE OR REPLACE FUNCTION adjust_league_loss_tracking_on_settlement()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_stake integer;
  v_return integer;
  v_net_result numeric;
  v_current_day integer;
BEGIN
  -- Only process if status changed and there's a league_id
  IF NEW.status = OLD.status OR NEW.league_id IS NULL THEN
    RETURN NEW;
  END IF;
  
  -- Only process won bets (losses already counted on placement)
  IF NEW.status != 'won' THEN
    RETURN NEW;
  END IF;
  
  -- Get the stake and return
  IF TG_TABLE_NAME = 'race_bets' THEN
    v_stake := NEW.stake_tokens;
    v_return := COALESCE(NEW.return_tokens, 0);
  ELSIF TG_TABLE_NAME = 'soccer_bets' THEN
    v_stake := NEW.stake;
    v_return := COALESCE(NEW.potential_return, 0);
  ELSE
    RETURN NEW;
  END IF;
  
  -- Calculate net result
  v_net_result := v_stake - v_return;
  
  -- Get player's current day number
  v_current_day := get_player_league_day_number(NEW.user_id, NEW.league_id);
  
  -- Update tracking for this day
  UPDATE league_daily_loss_tracking
  SET 
    total_losses_today = GREATEST(total_losses_today + v_net_result, 0),
    last_updated = now()
  WHERE user_id = NEW.user_id
    AND league_id = NEW.league_id
    AND league_day_number = v_current_day;
  
  RETURN NEW;
END;
$$;

-- Update indexes
DROP INDEX IF EXISTS idx_league_loss_tracking_user_league_date;
CREATE INDEX IF NOT EXISTS idx_league_loss_tracking_user_league_day 
  ON league_daily_loss_tracking(user_id, league_id, league_day_number);

-- Add index for querying by calendar date (for admin/audit purposes)
CREATE INDEX IF NOT EXISTS idx_league_loss_tracking_date 
  ON league_daily_loss_tracking(tracking_date);

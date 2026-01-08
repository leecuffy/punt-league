/*
  # Simplify Leagues to Auto-Track All Bets

  ## Overview
  Simplifies the league system to automatically track ALL bets for ALL leagues a player is in.
  Removes complex daily loss limits, caps, and per-bet league tracking.

  ## Changes

  1. **Drop Unnecessary Tables**
     - Drop `league_daily_loss_tracking` (no longer needed)

  2. **Simplify Leagues Table**
     - Remove `daily_loss_cap` column
     - Remove `max_tokens_per_day` constraint
     - Keep basic league structure (name, description, members, etc.)

  3. **Simplify Betting Tables**
     - Remove `league_id` from `race_bets`
     - Remove `league_id` from `soccer_bets`
     - Remove `counts_for_league` from `race_bets`
     - Remove `counts_for_league` from `soccer_bets`

  4. **Update Leaderboard Function**
     - Track ALL bets from league members (no filtering by league_id)
     - Calculate stats from all user bets
     - Rank by net profit/loss

  5. **Clean Up Functions & Triggers**
     - Remove all loss tracking functions
     - Remove bet counting functions
     - Keep simple leaderboard update triggers

  ## Result
  When a player places any bet, it automatically counts toward all leagues they're in.
  Simple, straightforward competitive betting.
*/

-- ========================================
-- STEP 1: DROP LOSS TRACKING TABLE
-- ========================================

DROP TABLE IF EXISTS league_daily_loss_tracking CASCADE;

-- ========================================
-- STEP 2: REMOVE COLUMNS FROM LEAGUES
-- ========================================

-- Remove daily_loss_cap column
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'leagues' AND column_name = 'daily_loss_cap'
  ) THEN
    ALTER TABLE leagues DROP COLUMN daily_loss_cap;
  END IF;
END $$;

-- Remove max_tokens_per_day column (in case it still exists)
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'leagues' AND column_name = 'max_tokens_per_day'
  ) THEN
    ALTER TABLE leagues DROP COLUMN max_tokens_per_day;
  END IF;
END $$;

-- ========================================
-- STEP 3: REMOVE COLUMNS FROM BETTING TABLES
-- ========================================

-- Remove league_id and counts_for_league from race_bets
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'race_bets' AND column_name = 'league_id'
  ) THEN
    ALTER TABLE race_bets DROP COLUMN league_id;
  END IF;
  
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'race_bets' AND column_name = 'counts_for_league'
  ) THEN
    ALTER TABLE race_bets DROP COLUMN counts_for_league;
  END IF;
END $$;

-- Remove league_id and counts_for_league from soccer_bets
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'soccer_bets' AND column_name = 'league_id'
  ) THEN
    ALTER TABLE soccer_bets DROP COLUMN league_id;
  END IF;
  
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'soccer_bets' AND column_name = 'counts_for_league'
  ) THEN
    ALTER TABLE soccer_bets DROP COLUMN counts_for_league;
  END IF;
END $$;

-- ========================================
-- STEP 4: DROP OLD INDEXES
-- ========================================

DROP INDEX IF EXISTS idx_race_bets_league_id;
DROP INDEX IF EXISTS idx_race_bets_counts_for_league;
DROP INDEX IF EXISTS idx_soccer_bets_counts_for_league;
DROP INDEX IF EXISTS idx_league_loss_tracking_user_league_date;
DROP INDEX IF EXISTS idx_league_loss_tracking_user_league_day;
DROP INDEX IF EXISTS idx_league_loss_tracking_date;

-- ========================================
-- STEP 5: DROP OLD FUNCTIONS & TRIGGERS
-- ========================================

-- Drop loss tracking triggers
DROP TRIGGER IF EXISTS race_bet_placed_update_tracking ON race_bets;
DROP TRIGGER IF EXISTS soccer_bet_placed_update_tracking ON soccer_bets;
DROP TRIGGER IF EXISTS race_bet_settled_adjust_tracking ON race_bets;
DROP TRIGGER IF EXISTS soccer_bet_settled_adjust_tracking ON soccer_bets;

-- Drop loss tracking functions
DROP FUNCTION IF EXISTS get_player_league_day_number(uuid, uuid);
DROP FUNCTION IF EXISTS get_daily_loss_limit(uuid, uuid);
DROP FUNCTION IF EXISTS check_bet_counts_for_league(uuid, uuid, integer);
DROP FUNCTION IF EXISTS update_league_loss_tracking_on_bet();
DROP FUNCTION IF EXISTS adjust_league_loss_tracking_on_settlement();

-- ========================================
-- STEP 6: UPDATE LEADERBOARD FUNCTION
-- ========================================

-- Updated function: automatically tracks ALL bets for league members
CREATE OR REPLACE FUNCTION update_league_leaderboards(p_league_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  -- Delete existing leaderboard entries for this league
  DELETE FROM league_leaderboards WHERE league_id = p_league_id;
  
  -- Calculate and insert new leaderboard data
  -- Combines ALL bets from users who are members of this league
  WITH combined_bets AS (
    -- Race bets from league members
    SELECT
      rb.user_id,
      rb.stake_tokens as stake,
      rb.return_tokens as return_amount,
      rb.status
    FROM race_bets rb
    INNER JOIN league_members lm ON lm.user_id = rb.user_id
    WHERE lm.league_id = p_league_id
    
    UNION ALL
    
    -- Soccer bets from league members
    SELECT
      sb.user_id,
      sb.stake,
      sb.potential_return as return_amount,
      sb.status
    FROM soccer_bets sb
    INNER JOIN league_members lm ON lm.user_id = sb.user_id
    WHERE lm.league_id = p_league_id
  ),
  user_stats AS (
    SELECT
      user_id,
      COUNT(*) as total_bets,
      COUNT(*) FILTER (WHERE status = 'won') as winning_bets,
      SUM(stake) as total_staked,
      SUM(CASE WHEN status = 'won' THEN return_amount ELSE 0 END) as total_winnings,
      SUM(CASE 
        WHEN status = 'won' THEN return_amount - stake
        WHEN status = 'lost' THEN -stake
        ELSE 0
      END) as profit_loss,
      CASE 
        WHEN COUNT(*) > 0 THEN 
          (COUNT(*) FILTER (WHERE status = 'won')::numeric / COUNT(*)::numeric * 100)
        ELSE 0
      END as win_rate
    FROM combined_bets
    GROUP BY user_id
  )
  INSERT INTO league_leaderboards (
    user_id,
    league_id,
    total_bets,
    winning_bets,
    total_staked,
    total_winnings,
    profit_loss,
    win_rate,
    rank
  )
  SELECT
    lm.user_id,
    lm.league_id,
    COALESCE(us.total_bets, 0),
    COALESCE(us.winning_bets, 0),
    COALESCE(us.total_staked, 0),
    COALESCE(us.total_winnings, 0),
    COALESCE(us.profit_loss, 0),
    COALESCE(us.win_rate, 0),
    ROW_NUMBER() OVER (
      ORDER BY COALESCE(us.profit_loss, 0) DESC NULLS LAST
    ) as rank
  FROM league_members lm
  LEFT JOIN user_stats us ON us.user_id = lm.user_id
  WHERE lm.league_id = p_league_id;
END;
$$;

-- The trigger function stays the same - it just calls update_league_leaderboards
-- for all leagues the user is in
CREATE OR REPLACE FUNCTION trigger_update_league_leaderboards()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  -- Update leaderboards for ALL leagues the user is in
  PERFORM update_league_leaderboards(league_id)
  FROM league_members
  WHERE user_id = COALESCE(NEW.user_id, OLD.user_id);
  
  RETURN COALESCE(NEW, OLD);
END;
$$;

-- Ensure triggers are in place for both bet tables
DROP TRIGGER IF EXISTS race_bets_update_leaderboards ON race_bets;
CREATE TRIGGER race_bets_update_leaderboards
  AFTER INSERT OR UPDATE OR DELETE ON race_bets
  FOR EACH ROW
  EXECUTE FUNCTION trigger_update_league_leaderboards();

DROP TRIGGER IF EXISTS soccer_bets_update_leaderboards ON soccer_bets;
CREATE TRIGGER soccer_bets_update_leaderboards
  AFTER INSERT OR UPDATE OR DELETE ON soccer_bets
  FOR EACH ROW
  EXECUTE FUNCTION trigger_update_league_leaderboards();

-- ========================================
-- STEP 7: REFRESH ALL LEADERBOARDS
-- ========================================

-- Recalculate all league leaderboards with the new simplified logic
DO $$
DECLARE
  league_record RECORD;
BEGIN
  FOR league_record IN SELECT id FROM leagues WHERE archived = false
  LOOP
    PERFORM update_league_leaderboards(league_record.id);
  END LOOP;
END $$;

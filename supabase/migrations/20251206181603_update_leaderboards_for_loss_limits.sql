/*
  # Update Leaderboards to Respect Loss Limits

  ## Changes
  - Update the leaderboard calculation function to:
    1. Only count bets where counts_for_league = true
    2. Only count bets that match the league_id
    3. Include both race_bets and soccer_bets
  - Add trigger for soccer_bets to update leaderboards
  
  This ensures that bets placed beyond the daily loss limit don't count towards league standings.
*/

-- Updated function to calculate league leaderboards with loss limit support
CREATE OR REPLACE FUNCTION update_league_leaderboards(p_league_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  -- Delete existing leaderboard entries for this league
  DELETE FROM league_leaderboards WHERE league_id = p_league_id;
  
  -- Calculate and insert new leaderboard data
  -- Combines both race_bets and soccer_bets
  WITH combined_bets AS (
    -- Race bets
    SELECT
      user_id,
      stake_tokens as stake,
      return_tokens as return_amount,
      status
    FROM race_bets
    WHERE league_id = p_league_id
      AND counts_for_league = true
    
    UNION ALL
    
    -- Soccer bets
    SELECT
      user_id,
      stake,
      potential_return as return_amount,
      status
    FROM soccer_bets
    WHERE league_id = p_league_id
      AND counts_for_league = true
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

-- Add trigger for soccer_bets updates
DROP TRIGGER IF EXISTS soccer_bets_update_leaderboards ON soccer_bets;
CREATE TRIGGER soccer_bets_update_leaderboards
  AFTER INSERT OR UPDATE OR DELETE ON soccer_bets
  FOR EACH ROW
  EXECUTE FUNCTION trigger_update_league_leaderboards();

-- Refresh all league leaderboards with the new calculation
DO $$
DECLARE
  league_record RECORD;
BEGIN
  FOR league_record IN SELECT id FROM leagues WHERE archived = false
  LOOP
    PERFORM update_league_leaderboards(league_record.id);
  END LOOP;
END $$;

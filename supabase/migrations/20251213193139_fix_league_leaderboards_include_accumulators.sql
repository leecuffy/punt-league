/*
  # Fix League Leaderboards to Include Accumulator Bets

  1. Changes
    - Update update_league_leaderboards function to include accumulator_bets
    - Now counts all three bet types: race_bets, soccer_bets, and accumulator_bets
    
  2. Purpose
    - Ensure league standings reflect all betting activity
    - Fix issue where accumulator bets weren't being counted
*/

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
      CASE 
        WHEN sb.status = 'won' THEN sb.potential_return
        ELSE 0
      END as return_amount,
      sb.status
    FROM soccer_bets sb
    INNER JOIN league_members lm ON lm.user_id = sb.user_id
    WHERE lm.league_id = p_league_id

    UNION ALL

    -- Accumulator bets from league members
    SELECT
      ab.user_id,
      ab.total_stake::integer as stake,
      ab.actual_return::integer as return_amount,
      ab.status
    FROM accumulator_bets ab
    INNER JOIN league_members lm ON lm.user_id = ab.user_id
    WHERE lm.league_id = p_league_id
    AND ab.status IN ('won', 'lost', 'void')  -- Only count settled bets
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

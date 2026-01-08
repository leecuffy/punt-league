/*
  # Fix League Leaderboards Function - Use Correct Column Names
  
  1. Problem
    - update_league_leaderboards function uses wrong column names
    - Actual table has: total_staked, total_winnings, profit_loss, winning_bets
    - Function was trying to insert: total_wagered, total_won, net_profit, successful_bets
    - This breaks bet settlement completely
    
  2. Solution
    - Update function to match actual table schema
    - Use correct column names
*/

CREATE OR REPLACE FUNCTION public.update_league_leaderboards(p_league_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  -- Rebuild leaderboard for this league with CORRECT column names
  DELETE FROM league_leaderboards WHERE league_id = p_league_id;
  
  INSERT INTO league_leaderboards (
    league_id,
    user_id,
    total_staked,
    total_winnings,
    profit_loss,
    win_rate,
    total_bets,
    winning_bets
  )
  SELECT 
    p_league_id,
    lm.user_id,
    COALESCE(SUM(
      CASE 
        WHEN rb.status IN ('won', 'lost') THEN rb.stake_tokens
        WHEN sb.status IN ('won', 'lost') THEN sb.stake
        WHEN ab.status IN ('won', 'lost') THEN ab.total_stake
        ELSE 0 
      END
    ), 0) as total_staked,
    COALESCE(SUM(
      CASE 
        WHEN rb.status = 'won' THEN rb.return_tokens
        WHEN sb.status = 'won' THEN sb.return_amount
        WHEN ab.status = 'won' THEN ab.actual_return
        ELSE 0 
      END
    ), 0) as total_winnings,
    COALESCE(SUM(
      CASE 
        WHEN rb.status = 'won' THEN rb.return_tokens - rb.stake_tokens
        WHEN rb.status = 'lost' THEN -rb.stake_tokens
        WHEN sb.status = 'won' THEN sb.return_amount - sb.stake
        WHEN sb.status = 'lost' THEN -sb.stake
        WHEN ab.status = 'won' THEN ab.actual_return - ab.total_stake
        WHEN ab.status = 'lost' THEN -ab.total_stake
        ELSE 0 
      END
    ), 0) as profit_loss,
    CASE 
      WHEN COUNT(CASE WHEN rb.status IN ('won', 'lost') OR sb.status IN ('won', 'lost') OR ab.status IN ('won', 'lost') THEN 1 END) > 0
      THEN (COUNT(CASE WHEN rb.status = 'won' OR sb.status = 'won' OR ab.status = 'won' THEN 1 END)::decimal / 
            COUNT(CASE WHEN rb.status IN ('won', 'lost') OR sb.status IN ('won', 'lost') OR ab.status IN ('won', 'lost') THEN 1 END)::decimal) * 100
      ELSE 0 
    END as win_rate,
    COUNT(CASE WHEN rb.id IS NOT NULL OR sb.id IS NOT NULL OR ab.id IS NOT NULL THEN 1 END) as total_bets,
    COUNT(CASE WHEN rb.status = 'won' OR sb.status = 'won' OR ab.status = 'won' THEN 1 END) as winning_bets
  FROM league_members lm
  LEFT JOIN race_bets rb ON rb.user_id = lm.user_id AND rb.league_id = p_league_id
  LEFT JOIN soccer_bets sb ON sb.user_id = lm.user_id AND sb.league_id = p_league_id
  LEFT JOIN accumulator_bets ab ON ab.user_id = lm.user_id AND ab.league_id = p_league_id
  WHERE lm.league_id = p_league_id
  GROUP BY lm.user_id;
END;
$function$;

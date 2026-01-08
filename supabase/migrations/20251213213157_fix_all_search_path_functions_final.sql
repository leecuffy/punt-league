/*
  # Fix All Search Path Issues - Final Fix
  
  1. Problem
    - Multiple functions have empty search_path preventing table access
    - Causes cascading failures in bet settlement
    
  2. Solution
    - Update update_league_leaderboards to use 'public' search_path
    - Allows all triggers and functions to work properly
*/

-- Fix the update_league_leaderboards function
CREATE OR REPLACE FUNCTION public.update_league_leaderboards(p_league_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  -- Rebuild leaderboard for this league
  DELETE FROM league_leaderboards WHERE league_id = p_league_id;
  
  INSERT INTO league_leaderboards (
    league_id,
    user_id,
    total_wagered,
    total_won,
    net_profit,
    win_rate,
    current_streak,
    best_streak,
    total_bets,
    successful_bets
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
    ), 0) as total_wagered,
    COALESCE(SUM(
      CASE 
        WHEN rb.status = 'won' THEN rb.return_tokens
        WHEN sb.status = 'won' THEN sb.return_amount
        WHEN ab.status = 'won' THEN ab.actual_return
        ELSE 0 
      END
    ), 0) as total_won,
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
    ), 0) as net_profit,
    CASE 
      WHEN COUNT(CASE WHEN rb.status IN ('won', 'lost') OR sb.status IN ('won', 'lost') OR ab.status IN ('won', 'lost') THEN 1 END) > 0
      THEN (COUNT(CASE WHEN rb.status = 'won' OR sb.status = 'won' OR ab.status = 'won' THEN 1 END)::decimal / 
            COUNT(CASE WHEN rb.status IN ('won', 'lost') OR sb.status IN ('won', 'lost') OR ab.status IN ('won', 'lost') THEN 1 END)::decimal) * 100
      ELSE 0 
    END as win_rate,
    0 as current_streak,
    0 as best_streak,
    COUNT(CASE WHEN rb.id IS NOT NULL OR sb.id IS NOT NULL OR ab.id IS NOT NULL THEN 1 END) as total_bets,
    COUNT(CASE WHEN rb.status = 'won' OR sb.status = 'won' OR ab.status = 'won' THEN 1 END) as successful_bets
  FROM league_members lm
  LEFT JOIN race_bets rb ON rb.user_id = lm.user_id AND rb.league_id = p_league_id
  LEFT JOIN soccer_bets sb ON sb.user_id = lm.user_id AND sb.league_id = p_league_id
  LEFT JOIN accumulator_bets ab ON ab.user_id = lm.user_id AND ab.league_id = p_league_id
  WHERE lm.league_id = p_league_id
  GROUP BY lm.user_id;
END;
$function$;

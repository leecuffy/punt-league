/*
  # Fix Multiple Bet Group Status Function Search Path

  1. Problem
    - The update_multiple_bet_group_status() function has search_path set to ''
    - This causes "relation does not exist" errors when trying to access accumulator_bets table
    - Prevents accumulator legs from settling properly
  
  2. Changes
    - Set search_path to 'public' for update_multiple_bet_group_status()
    - This allows the function to find tables in the public schema
  
  3. Impact
    - Fixes settlement of accumulator bets
    - Allows 5pm and 5:30pm race legs to settle properly
*/

-- Fix the search path for update_multiple_bet_group_status
ALTER FUNCTION public.update_multiple_bet_group_status() SET search_path = 'public';

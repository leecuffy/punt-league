/*
  # Fix Apply Consolation Bonus Function Search Path

  1. Problem
    - The apply_consolation_bonus() function has search_path set to ''
    - This causes "relation does not exist" errors when accessing multiple_bet_groups table
    - Prevents accumulator legs from settling when they're part of multiple bet groups
  
  2. Changes
    - Set search_path to 'public' for apply_consolation_bonus()
    - This allows the function to find tables in the public schema
  
  3. Impact
    - Fixes settlement of accumulator bets in multiple bet groups
    - Allows the 6pm race leg to settle properly
*/

-- Fix the search path for apply_consolation_bonus
ALTER FUNCTION public.apply_consolation_bonus(p_group_id uuid) SET search_path = 'public';

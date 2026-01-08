/*
  # Fix Multiple Bet Group Reference Function Search Path
  
  1. Issue
    - set_multiple_bet_group_reference() has search_path='' (empty)
    - This prevents it from finding generate_bet_reference()
    - Causes "function generate_bet_reference() does not exist" error
    
  2. Changes
    - Update set_multiple_bet_group_reference to use proper search_path
    - Set search_path = 'public, pg_temp' for security and function access
    
  3. Security
    - SECURITY DEFINER with explicit search_path prevents injection
*/

-- Fix the trigger function with proper search_path
CREATE OR REPLACE FUNCTION set_multiple_bet_group_reference()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NEW.bet_reference IS NULL OR NEW.bet_reference = '' THEN
    NEW.bet_reference := generate_bet_reference();
  END IF;
  RETURN NEW;
END;
$$;

COMMENT ON FUNCTION set_multiple_bet_group_reference IS 'BEFORE INSERT trigger to auto-generate bet references for multiple bet groups';

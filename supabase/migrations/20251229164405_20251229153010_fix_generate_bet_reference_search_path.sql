/*
  # Fix generate_bet_reference Function Search Path Issue
  
  1. Issue
    - generate_bet_reference() has search_path = '' which causes it to fail
    - This prevents bet inserts from working as the BEFORE INSERT trigger fails
    - When trigger fails, bet is not saved but tokens may still be deducted in old code
    
  2. Changes
    - Update generate_bet_reference to use search_path = 'public, pg_temp'
    - Ensures function can access race_bets, soccer_bets, accumulator_bets tables
    
  3. Security
    - Uses public schema with pg_temp for secure function execution
*/

-- Fix generate_bet_reference function with proper search_path
CREATE OR REPLACE FUNCTION generate_bet_reference()
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  reference text;
  date_part text;
  random_part text;
  exists_check boolean;
BEGIN
  -- Generate date part (YYYYMMDD)
  date_part := to_char(NOW(), 'YYYYMMDD');
  
  -- Keep trying until we get a unique reference
  LOOP
    -- Generate random 5-character alphanumeric string (uppercase)
    random_part := upper(substring(md5(random()::text || clock_timestamp()::text) from 1 for 5));
    
    -- Combine into reference format
    reference := 'BET-' || date_part || '-' || random_part;
    
    -- Check if this reference already exists in any bet table
    SELECT EXISTS (
      SELECT 1 FROM public.race_bets WHERE bet_reference = reference
      UNION ALL
      SELECT 1 FROM public.soccer_bets WHERE bet_reference = reference
      UNION ALL
      SELECT 1 FROM public.accumulator_bets WHERE bet_reference = reference
    ) INTO exists_check;
    
    -- If reference doesn't exist, we're good
    EXIT WHEN NOT exists_check;
  END LOOP;
  
  RETURN reference;
END;
$$;

-- Ensure all trigger functions use proper search_path
CREATE OR REPLACE FUNCTION set_bet_reference()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NEW.bet_reference IS NULL THEN
    NEW.bet_reference := generate_bet_reference();
  END IF;
  RETURN NEW;
END;
$$;

COMMENT ON FUNCTION generate_bet_reference IS 'Generates unique bet reference IDs with proper schema access';
COMMENT ON FUNCTION set_bet_reference IS 'BEFORE INSERT trigger to auto-generate bet references';

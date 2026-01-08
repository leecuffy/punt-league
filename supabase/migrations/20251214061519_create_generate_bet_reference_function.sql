/*
  # Create Bet Reference Generator Function
  
  1. New Function
    - `generate_bet_reference()` - Generates unique bet reference IDs
    - Format: BET-YYYYMMDD-XXXXX (e.g., BET-20251214-A3F9K)
    
  2. Security
    - SECURITY DEFINER for proper permissions
    - SET search_path for safety
*/

CREATE OR REPLACE FUNCTION public.generate_bet_reference()
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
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
      SELECT 1 FROM race_bets WHERE bet_reference = reference
      UNION ALL
      SELECT 1 FROM soccer_bets WHERE bet_reference = reference
      UNION ALL
      SELECT 1 FROM accumulator_bets WHERE bet_reference = reference
    ) INTO exists_check;
    
    -- If reference doesn't exist, we're good
    EXIT WHEN NOT exists_check;
  END LOOP;
  
  RETURN reference;
END;
$function$;

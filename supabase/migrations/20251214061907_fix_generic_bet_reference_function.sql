/*
  # Fix Generic Bet Reference Function
  
  1. Changes
    - Update set_bet_reference() to use proper search_path
    - Ensures it can call generate_bet_reference() correctly
*/

-- Fix the generic set_bet_reference function
CREATE OR REPLACE FUNCTION public.set_bet_reference()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.bet_reference IS NULL THEN
    NEW.bet_reference := public.generate_bet_reference();
  END IF;
  RETURN NEW;
END;
$function$;

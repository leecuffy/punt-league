/*
  # Fix Bet Reference Trigger Functions Search Path
  
  1. Issue
    - Trigger functions calling generate_bet_reference() have empty search_path
    - This causes "function generate_bet_reference() does not exist" errors
    
  2. Changes
    - Update all bet reference trigger functions to use proper search_path
    - Ensures they can find generate_bet_reference() in public schema
    
  3. Security
    - Uses 'public' search_path for proper function resolution
*/

-- Fix set_accumulator_bet_reference function
CREATE OR REPLACE FUNCTION public.set_accumulator_bet_reference()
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

-- Fix set_race_bet_reference function (if exists)
CREATE OR REPLACE FUNCTION public.set_race_bet_reference()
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

-- Fix set_soccer_bet_reference function (if exists)
CREATE OR REPLACE FUNCTION public.set_soccer_bet_reference()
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

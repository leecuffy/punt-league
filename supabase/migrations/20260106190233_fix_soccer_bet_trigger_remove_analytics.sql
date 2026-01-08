/*
  # Fix Soccer Bet Trigger - Remove Analytics

  1. Changes
    - Remove user_analytics insert from process_soccer_bet() function
    - The user_analytics table doesn't exist and is not critical for bet placement
    
  2. Details
    - Fixes "relation 'public.user_analytics' does not exist" error
    - Allows bets to be placed successfully
*/

CREATE OR REPLACE FUNCTION public.process_soccer_bet()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  fixture_status text;
  fixture_start timestamptz;
BEGIN
  -- Check fixture exists and is upcoming
  SELECT status, start_time INTO fixture_status, fixture_start
  FROM public.soccer_fixtures
  WHERE id = NEW.fixture_id;

  IF fixture_status IS NULL THEN
    RAISE EXCEPTION 'Fixture not found';
  END IF;

  IF fixture_status != 'upcoming' THEN
    RAISE EXCEPTION 'Cannot bet on fixture with status: %', fixture_status;
  END IF;

  -- Check if fixture has already started
  IF fixture_start <= now() THEN
    RAISE EXCEPTION 'Cannot bet on fixture that has already started';
  END IF;

  -- Calculate potential return
  NEW.potential_return := FLOOR(NEW.stake * NEW.odds);

  RETURN NEW;
END;
$function$;
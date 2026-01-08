/*
  # Fix Soccer Bet Trigger Schema Reference

  1. Changes
    - Update process_soccer_bet() function to use explicit schema prefixes
    - Fixes "relation 'soccer_fixtures' does not exist" error
    
  2. Details
    - Function was using empty search_path but accessing tables without schema prefix
    - Now uses public.soccer_fixtures, public.user_analytics explicitly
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

  -- Track analytics
  INSERT INTO public.user_analytics (user_id, event_type, metadata)
  VALUES (
    NEW.user_id,
    'soccer_bet_placed',
    jsonb_build_object(
      'bet_id', NEW.id,
      'fixture_id', NEW.fixture_id,
      'stake', NEW.stake,
      'odds', NEW.odds,
      'market_type', NEW.market_type
    )
  );

  RETURN NEW;
END;
$function$;
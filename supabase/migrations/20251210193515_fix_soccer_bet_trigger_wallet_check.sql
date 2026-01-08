/*
  # Fix soccer bet trigger to check user_wallets

  1. Changes
    - Updates `process_soccer_bet()` trigger function
    - Changes balance check from `user_profiles` to `user_wallets` table
    - Fixes "column token_balance does not exist" error
  
  2. Security
    - Maintains SECURITY DEFINER for proper permission handling
    - Keeps all existing validation logic intact
*/

CREATE OR REPLACE FUNCTION process_soccer_bet()
RETURNS TRIGGER AS $$
DECLARE
  user_balance integer;
  fixture_status text;
  fixture_start timestamptz;
BEGIN
  SELECT status, start_time INTO fixture_status, fixture_start
  FROM soccer_fixtures WHERE id = NEW.fixture_id;

  IF fixture_status IS NULL THEN
    RAISE EXCEPTION 'Fixture not found';
  END IF;

  IF fixture_status != 'upcoming' THEN
    RAISE EXCEPTION 'Cannot bet on fixture with status: %', fixture_status;
  END IF;

  IF fixture_start <= now() THEN
    RAISE EXCEPTION 'Cannot bet on fixture that has already started';
  END IF;

  SELECT token_balance INTO user_balance
  FROM user_wallets WHERE user_id = NEW.user_id;

  IF user_balance IS NULL THEN
    RAISE EXCEPTION 'User wallet not found';
  END IF;

  IF user_balance < NEW.stake THEN
    RAISE EXCEPTION 'Insufficient token balance';
  END IF;

  NEW.potential_return := FLOOR(NEW.stake * NEW.odds);

  INSERT INTO user_analytics (user_id, event_type, metadata)
  VALUES (NEW.user_id, 'soccer_bet_placed',
    jsonb_build_object('bet_id', NEW.id, 'fixture_id', NEW.fixture_id,
      'stake', NEW.stake, 'odds', NEW.odds, 'market_type', NEW.market_type));

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
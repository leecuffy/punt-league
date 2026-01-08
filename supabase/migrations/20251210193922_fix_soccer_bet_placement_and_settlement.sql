/*
  # Fix Soccer Bet Placement and Settlement

  ## Summary
  Fixes critical bugs preventing football bets from being placed and settled correctly.
  Updates database functions to use user_wallets table instead of user_profiles.

  ## Changes Made

  1. **process_soccer_bet() Trigger Function**
     - Removes all token balance checking and deduction logic
     - Token operations now handled exclusively by deduct_tokens_for_bet RPC
     - Keeps fixture validation (status and start time checks)
     - Keeps potential return calculation and analytics tracking

  2. **settle_soccer_bets() Function**
     - Updates to credit winnings to user_wallets table instead of user_profiles
     - Ensures all payouts go to the correct wallet table
     - Maintains all bet settlement logic and analytics

  ## Impact
  - Football bets will now place successfully without token deduction conflicts
  - Settled bets will correctly credit user wallets
  - Users will see their winnings reflected in their balance
*/

-- Fix the bet placement trigger to remove token deduction logic
CREATE OR REPLACE FUNCTION process_soccer_bet()
RETURNS TRIGGER AS $$
DECLARE
  fixture_status text;
  fixture_start timestamptz;
BEGIN
  -- Check fixture exists and is upcoming
  SELECT status, start_time INTO fixture_status, fixture_start
  FROM soccer_fixtures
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
  
  -- NOTE: Token balance checking and deduction is handled by deduct_tokens_for_bet RPC
  -- called from the client after this trigger succeeds
  
  -- Calculate potential return
  NEW.potential_return := FLOOR(NEW.stake * NEW.odds);
  
  -- Track analytics
  INSERT INTO user_analytics (user_id, event_type, metadata)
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
$$ LANGUAGE plpgsql SECURITY DEFINER;

COMMENT ON FUNCTION process_soccer_bet() IS 'Validates soccer bet before insertion. Token deduction handled separately by deduct_tokens_for_bet RPC.';

-- Fix the settlement function to credit user_wallets instead of user_profiles
CREATE OR REPLACE FUNCTION settle_soccer_bets(p_fixture_id bigint)
RETURNS TABLE(
  settled_count integer,
  winning_bets integer,
  losing_bets integer,
  total_payout bigint
) AS $$
DECLARE
  v_fixture_status text;
  v_home_score integer;
  v_away_score integer;
  v_settled_count integer := 0;
  v_winning_bets integer := 0;
  v_losing_bets integer := 0;
  v_total_payout bigint := 0;
  bet_record RECORD;
  is_winner boolean;
BEGIN
  -- Get fixture details
  SELECT status, home_score, away_score
  INTO v_fixture_status, v_home_score, v_away_score
  FROM soccer_fixtures
  WHERE id = p_fixture_id;
  
  IF v_fixture_status != 'finished' THEN
    RAISE EXCEPTION 'Fixture is not finished';
  END IF;
  
  IF v_home_score IS NULL OR v_away_score IS NULL THEN
    RAISE EXCEPTION 'Fixture scores not available';
  END IF;
  
  -- Loop through all pending bets for this fixture
  FOR bet_record IN
    SELECT * FROM soccer_bets
    WHERE fixture_id = p_fixture_id AND status = 'pending'
  LOOP
    is_winner := false;
    
    -- Determine if bet won based on market type
    CASE bet_record.market_type
      WHEN 'match_winner' THEN
        IF bet_record.selection = 'home' AND v_home_score > v_away_score THEN
          is_winner := true;
        ELSIF bet_record.selection = 'away' AND v_away_score > v_home_score THEN
          is_winner := true;
        ELSIF bet_record.selection = 'draw' AND v_home_score = v_away_score THEN
          is_winner := true;
        END IF;
        
      WHEN 'over_under_2.5' THEN
        IF bet_record.selection = 'over' AND (v_home_score + v_away_score) > 2 THEN
          is_winner := true;
        ELSIF bet_record.selection = 'under' AND (v_home_score + v_away_score) <= 2 THEN
          is_winner := true;
        END IF;
        
      WHEN 'both_teams_score' THEN
        IF bet_record.selection = 'yes' AND v_home_score > 0 AND v_away_score > 0 THEN
          is_winner := true;
        ELSIF bet_record.selection = 'no' AND (v_home_score = 0 OR v_away_score = 0) THEN
          is_winner := true;
        END IF;
    END CASE;
    
    -- Update bet status
    IF is_winner THEN
      UPDATE soccer_bets
      SET status = 'won', settled_at = now()
      WHERE id = bet_record.id;
      
      -- Credit winnings to user_wallets (FIXED: was user_profiles)
      UPDATE user_wallets
      SET 
        token_balance = token_balance + bet_record.potential_return,
        updated_at = now()
      WHERE user_id = bet_record.user_id;
      
      v_winning_bets := v_winning_bets + 1;
      v_total_payout := v_total_payout + bet_record.potential_return;
    ELSE
      UPDATE soccer_bets
      SET status = 'lost', settled_at = now()
      WHERE id = bet_record.id;
      
      v_losing_bets := v_losing_bets + 1;
    END IF;
    
    v_settled_count := v_settled_count + 1;
    
    -- Track analytics
    INSERT INTO user_analytics (user_id, event_type, metadata)
    VALUES (
      bet_record.user_id,
      'soccer_bet_settled',
      jsonb_build_object(
        'bet_id', bet_record.id,
        'result', CASE WHEN is_winner THEN 'won' ELSE 'lost' END,
        'payout', CASE WHEN is_winner THEN bet_record.potential_return ELSE 0 END
      )
    );
  END LOOP;
  
  RETURN QUERY SELECT v_settled_count, v_winning_bets, v_losing_bets, v_total_payout;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

COMMENT ON FUNCTION settle_soccer_bets(bigint) IS 'Settles all pending bets for a finished fixture. Credits winnings to user_wallets table.';

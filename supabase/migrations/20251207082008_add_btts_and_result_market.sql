/*
  # Add BTTS & Result Combined Market

  ## Overview
  This migration adds a new combined market type "btts_and_result" to the soccer betting system. This market allows users to bet on both the match result AND whether both teams will score in a single selection.

  ## 1. Changes
  
  ### Update soccer_odds table
  - Add 'btts_and_result' to the market_type enum constraint
  
  ### New Market Selections
  The btts_and_result market has 6 possible selections:
  - `yes_home` - Both teams score AND home team wins
  - `yes_away` - Both teams score AND away team wins
  - `yes_draw` - Both teams score AND match ends in draw
  - `no_home` - At least one team doesn't score AND home team wins
  - `no_away` - At least one team doesn't score AND away team wins
  - `no_draw` - At least one team doesn't score AND match ends in draw

  ## 2. Settlement Logic
  Update the settle_soccer_bets function to handle the new market:
  - Check both conditions must be true for winning bet
  - Example: yes_home wins if home_score > away_score AND both scores > 0
  - Example: no_away wins if away_score > home_score AND (home_score = 0 OR away_score = 0)

  ## 3. Important Notes
  - This is a higher-risk market with typically better odds than single markets
  - Both conditions must be satisfied for the bet to win
  - Popular for accumulators due to attractive odds
*/

-- Drop the existing constraint and recreate with new market type
ALTER TABLE soccer_odds DROP CONSTRAINT IF EXISTS soccer_odds_market_type_check;

ALTER TABLE soccer_odds ADD CONSTRAINT soccer_odds_market_type_check 
  CHECK (market_type IN ('match_winner', 'over_under_2.5', 'both_teams_score', 'double_chance', 'handicap', 'btts_and_result'));

-- Update the settle_soccer_bets function to handle btts_and_result market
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
  both_scored boolean;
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
  
  -- Calculate if both teams scored
  both_scored := (v_home_score > 0 AND v_away_score > 0);
  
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
        IF bet_record.selection = 'yes' AND both_scored THEN
          is_winner := true;
        ELSIF bet_record.selection = 'no' AND NOT both_scored THEN
          is_winner := true;
        END IF;
        
      WHEN 'btts_and_result' THEN
        -- Both teams score + Result combinations
        IF bet_record.selection = 'yes_home' AND both_scored AND v_home_score > v_away_score THEN
          is_winner := true;
        ELSIF bet_record.selection = 'yes_away' AND both_scored AND v_away_score > v_home_score THEN
          is_winner := true;
        ELSIF bet_record.selection = 'yes_draw' AND both_scored AND v_home_score = v_away_score THEN
          is_winner := true;
        ELSIF bet_record.selection = 'no_home' AND NOT both_scored AND v_home_score > v_away_score THEN
          is_winner := true;
        ELSIF bet_record.selection = 'no_away' AND NOT both_scored AND v_away_score > v_home_score THEN
          is_winner := true;
        ELSIF bet_record.selection = 'no_draw' AND NOT both_scored AND v_home_score = v_away_score THEN
          is_winner := true;
        END IF;
    END CASE;
    
    -- Update bet status
    IF is_winner THEN
      UPDATE soccer_bets
      SET status = 'won', settled_at = now()
      WHERE id = bet_record.id;
      
      -- Credit winnings
      UPDATE user_profiles
      SET token_balance = token_balance + bet_record.potential_return
      WHERE id = bet_record.user_id;
      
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
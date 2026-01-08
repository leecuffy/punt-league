/*
  # Add Manual Bet Settlement Function
  
  1. Changes
    - Create function to manually settle race bets
    - Allows admin to set race winner and settle all pending bets for that race
  
  2. Usage
    - Call settle_race_manually(race_id, winner_horse_name)
*/

CREATE OR REPLACE FUNCTION settle_race_manually(
  p_race_id uuid,
  p_winner text,
  p_second text DEFAULT NULL,
  p_third text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_bet RECORD;
  v_bets_settled int := 0;
  v_bets_won int := 0;
  v_bets_lost int := 0;
  v_race_name text;
  v_runner RECORD;
  v_decimal_odds numeric;
  v_return_tokens int;
BEGIN
  SELECT race_name INTO v_race_name FROM races WHERE id = p_race_id;
  
  IF v_race_name IS NULL THEN
    RETURN jsonb_build_object('error', 'Race not found');
  END IF;

  UPDATE races 
  SET 
    status = 'result',
    result_data = jsonb_build_object(
      'winner', p_winner,
      'second', p_second,
      'third', p_third,
      'placed', ARRAY[p_winner, p_second, p_third],
      'settled_manually', true,
      'settled_at', now()
    )
  WHERE id = p_race_id;

  FOR v_bet IN 
    SELECT rb.*, rr.odds_decimal, rr.best_odds
    FROM race_bets rb
    LEFT JOIN race_runners rr ON rr.race_id = rb.race_id AND rr.horse_name = rb.selection
    WHERE rb.race_id = p_race_id AND rb.status = 'pending'
  LOOP
    v_decimal_odds := COALESCE(v_bet.best_odds::numeric, v_bet.odds_decimal, v_bet.odds::numeric, 2.0);
    v_return_tokens := 0;

    IF v_bet.bet_type = 'win' AND v_bet.selection = p_winner THEN
      v_return_tokens := ROUND(v_bet.stake_tokens * v_decimal_odds);
      v_bets_won := v_bets_won + 1;
      
      UPDATE race_bets 
      SET status = 'won', settled_at = now(), return_tokens = v_return_tokens, final_odds_used = v_decimal_odds::text
      WHERE id = v_bet.id;

      UPDATE user_wallets 
      SET token_balance = token_balance + v_return_tokens, total_earned = total_earned + v_return_tokens
      WHERE user_id = v_bet.user_id;

      INSERT INTO token_transactions (user_id, transaction_type, amount, description, metadata)
      VALUES (v_bet.user_id, 'bet_won', v_return_tokens, 'Won bet on ' || v_bet.selection || ' - ' || v_race_name,
              jsonb_build_object('bet_id', v_bet.id, 'race_id', p_race_id, 'selection', v_bet.selection, 'odds', v_decimal_odds));
    
    ELSIF v_bet.bet_type = 'place' AND (v_bet.selection = p_winner OR v_bet.selection = p_second OR v_bet.selection = p_third) THEN
      v_return_tokens := ROUND(v_bet.stake_tokens * (1 + (v_decimal_odds - 1) * 0.25));
      v_bets_won := v_bets_won + 1;
      
      UPDATE race_bets 
      SET status = 'won', settled_at = now(), return_tokens = v_return_tokens, final_odds_used = v_decimal_odds::text
      WHERE id = v_bet.id;

      UPDATE user_wallets 
      SET token_balance = token_balance + v_return_tokens, total_earned = total_earned + v_return_tokens
      WHERE user_id = v_bet.user_id;

      INSERT INTO token_transactions (user_id, transaction_type, amount, description, metadata)
      VALUES (v_bet.user_id, 'bet_won', v_return_tokens, 'Won place bet on ' || v_bet.selection || ' - ' || v_race_name,
              jsonb_build_object('bet_id', v_bet.id, 'race_id', p_race_id, 'selection', v_bet.selection, 'odds', v_decimal_odds));
    
    ELSE
      v_bets_lost := v_bets_lost + 1;
      UPDATE race_bets 
      SET status = 'lost', settled_at = now(), return_tokens = 0
      WHERE id = v_bet.id;
    END IF;

    v_bets_settled := v_bets_settled + 1;
  END LOOP;

  RETURN jsonb_build_object(
    'success', true,
    'race_name', v_race_name,
    'winner', p_winner,
    'bets_settled', v_bets_settled,
    'bets_won', v_bets_won,
    'bets_lost', v_bets_lost
  );
END;
$$;
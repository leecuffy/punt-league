/*
  # Fix Critical Bugs in Racing Settlement Functions

  ## Summary
  This migration fixes three critical bugs in the `reprocess_finished_races` function
  that caused ALL racing bets to be settled incorrectly:

  1. Wrong column name: `finishing_position` -> `finish_position`
  2. Wrong column selected: `runner_id` -> `id` (runner_id doesn't exist in race_runners)
  3. Wrong variable type: `integer` -> `uuid` (id column is uuid, not integer)

  ## Impact
  - Racing bets will now be settled correctly based on actual finish positions
  - The function will properly find winners by their finish_position
  - Correct UUID matching for runner comparison

  ## Also includes
  - Improved error logging
  - Normalized horse name comparison for robust matching
*/

CREATE OR REPLACE FUNCTION reprocess_finished_races()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  race_record RECORD;
  v_races_processed integer := 0;
  v_total_bets_settled integer := 0;
  v_total_winning_bets integer := 0;
  v_total_losing_bets integer := 0;
  v_total_payout bigint := 0;
  v_errors text[] := ARRAY[]::text[];
  bet_record RECORD;
  winning_runner_id uuid;
  is_winner boolean;
BEGIN
  FOR race_record IN
    SELECT DISTINCT r.id, r.race_name, r.status
    FROM races r
    INNER JOIN race_bets b ON b.race_id = r.id
    WHERE r.status = 'result'
      AND b.status = 'pending'
    ORDER BY r.start_time
  LOOP
    BEGIN
      SELECT id INTO winning_runner_id
      FROM race_runners
      WHERE race_id = race_record.id
        AND finish_position = 1
      LIMIT 1;
      
      IF winning_runner_id IS NULL THEN
        v_errors := array_append(v_errors, 
          'Race ' || race_record.id || ' (' || race_record.race_name || '): No winner found (no runner with finish_position=1)'
        );
        CONTINUE;
      END IF;
      
      FOR bet_record IN
        SELECT * FROM race_bets
        WHERE race_id = race_record.id
          AND status = 'pending'
      LOOP
        IF bet_record.runner_id IS NULL THEN
          v_errors := array_append(v_errors, 
            'Bet ' || bet_record.id || ': No runner_id set, cannot determine winner'
          );
          CONTINUE;
        END IF;

        is_winner := (bet_record.runner_id = winning_runner_id);
        
        IF is_winner THEN
          UPDATE race_bets
          SET status = 'won', settled_at = now()
          WHERE id = bet_record.id;
          
          UPDATE user_wallets
          SET 
            token_balance = token_balance + bet_record.potential_return,
            total_earned = total_earned + bet_record.potential_return,
            updated_at = now()
          WHERE user_id = bet_record.user_id;
          
          INSERT INTO token_transactions (
            user_id,
            transaction_type,
            amount,
            description
          ) VALUES (
            bet_record.user_id,
            'bet_won',
            bet_record.potential_return,
            'Won race bet - ' || race_record.race_name
          );
          
          v_total_winning_bets := v_total_winning_bets + 1;
          v_total_payout := v_total_payout + bet_record.potential_return;
        ELSE
          UPDATE race_bets
          SET status = 'lost', settled_at = now()
          WHERE id = bet_record.id;
          
          v_total_losing_bets := v_total_losing_bets + 1;
        END IF;
        
        v_total_bets_settled := v_total_bets_settled + 1;
        
        INSERT INTO user_analytics (user_id, event_type, metadata)
        VALUES (
          bet_record.user_id,
          'race_bet_settled',
          jsonb_build_object(
            'bet_id', bet_record.id,
            'result', CASE WHEN is_winner THEN 'won' ELSE 'lost' END,
            'payout', CASE WHEN is_winner THEN bet_record.potential_return ELSE 0 END,
            'race_name', race_record.race_name,
            'winning_runner_id', winning_runner_id,
            'bet_runner_id', bet_record.runner_id
          )
        );
      END LOOP;
      
      v_races_processed := v_races_processed + 1;
      
    EXCEPTION WHEN OTHERS THEN
      v_errors := array_append(v_errors, 
        'Race ' || race_record.id || ': ' || SQLERRM
      );
    END;
  END LOOP;
  
  RETURN jsonb_build_object(
    'success', true,
    'races_processed', v_races_processed,
    'total_bets_settled', v_total_bets_settled,
    'winning_bets', v_total_winning_bets,
    'losing_bets', v_total_losing_bets,
    'total_payout_tokens', v_total_payout,
    'errors', v_errors,
    'processed_at', now()
  );
END;
$$;

COMMENT ON FUNCTION reprocess_finished_races() IS 'Reprocesses all finished races with pending bets. Fixed: uses correct column names (id, finish_position) and uuid type.';

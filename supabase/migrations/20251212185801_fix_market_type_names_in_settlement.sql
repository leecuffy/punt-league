/*
  # Fix Market Type Names in Settlement Functions

  ## Summary
  Fixes incorrect market type names in settlement functions. The database stores:
  - `'over_under_2.5'` (with dot) not `'over_under_2_5'` (with underscore)
  - `'both_teams_score'` not `'btts'`

  ## Impact
  - Soccer bets with over/under and BTTS markets will now settle correctly
  - Accumulator legs with these market types will be properly evaluated

  ## Functions Updated
  1. `settle_all_ready_accumulators()` - Fixed market type comparisons
  2. `settle_soccer_bets_comprehensive()` - Fixed market type comparisons
*/

CREATE OR REPLACE FUNCTION settle_all_ready_accumulators()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  acc_record RECORD;
  leg_record RECORD;
  v_accumulators_processed integer := 0;
  v_accumulators_won integer := 0;
  v_accumulators_lost integer := 0;
  v_total_payout bigint := 0;
  v_errors text[] := ARRAY[]::text[];
  v_all_legs_won boolean;
  v_any_leg_lost boolean;
  v_unsettled_legs integer;
BEGIN
  FOR acc_record IN
    SELECT * FROM accumulator_bets
    WHERE status = 'pending'
    ORDER BY created_at
  LOOP
    BEGIN
      v_all_legs_won := true;
      v_any_leg_lost := false;
      v_unsettled_legs := 0;
      
      FOR leg_record IN
        SELECT * FROM accumulator_legs
        WHERE accumulator_id = acc_record.id
        ORDER BY id
      LOOP
        IF leg_record.status = 'lost' THEN
          v_any_leg_lost := true;
          v_all_legs_won := false;
        ELSIF leg_record.status = 'pending' THEN
          IF leg_record.sport_type = 'soccer' AND leg_record.fixture_id IS NOT NULL THEN
            DECLARE
              fixture_data RECORD;
              leg_won boolean := false;
            BEGIN
              SELECT * INTO fixture_data
              FROM soccer_fixtures
              WHERE id = leg_record.fixture_id;
              
              IF fixture_data.status = 'finished' AND fixture_data.home_score IS NOT NULL AND fixture_data.away_score IS NOT NULL THEN
                CASE leg_record.market_type
                  WHEN 'match_winner' THEN
                    CASE leg_record.selection
                      WHEN 'home' THEN leg_won := fixture_data.home_score > fixture_data.away_score;
                      WHEN 'away' THEN leg_won := fixture_data.away_score > fixture_data.home_score;
                      WHEN 'draw' THEN leg_won := fixture_data.home_score = fixture_data.away_score;
                    END CASE;
                  WHEN 'over_under_2.5' THEN
                    leg_won := CASE 
                      WHEN leg_record.selection = 'over' THEN (fixture_data.home_score + fixture_data.away_score) > 2.5
                      ELSE (fixture_data.home_score + fixture_data.away_score) < 2.5
                    END;
                  WHEN 'both_teams_score' THEN
                    leg_won := CASE 
                      WHEN leg_record.selection = 'yes' THEN fixture_data.home_score > 0 AND fixture_data.away_score > 0
                      ELSE fixture_data.home_score = 0 OR fixture_data.away_score = 0
                    END;
                  WHEN 'double_chance' THEN
                    CASE leg_record.selection
                      WHEN 'home_draw' THEN leg_won := fixture_data.home_score >= fixture_data.away_score;
                      WHEN 'away_draw' THEN leg_won := fixture_data.away_score >= fixture_data.home_score;
                      WHEN 'home_away' THEN leg_won := fixture_data.home_score != fixture_data.away_score;
                    END CASE;
                  WHEN 'btts_and_result' THEN
                    DECLARE
                      btts boolean := fixture_data.home_score > 0 AND fixture_data.away_score > 0;
                      home_win boolean := fixture_data.home_score > fixture_data.away_score;
                      away_win boolean := fixture_data.away_score > fixture_data.home_score;
                      is_draw boolean := fixture_data.home_score = fixture_data.away_score;
                    BEGIN
                      CASE leg_record.selection
                        WHEN 'home_yes' THEN leg_won := home_win AND btts;
                        WHEN 'home_no' THEN leg_won := home_win AND NOT btts;
                        WHEN 'away_yes' THEN leg_won := away_win AND btts;
                        WHEN 'away_no' THEN leg_won := away_win AND NOT btts;
                        WHEN 'draw_yes' THEN leg_won := is_draw AND btts;
                        WHEN 'draw_no' THEN leg_won := is_draw AND NOT btts;
                      END CASE;
                    END;
                  ELSE
                    v_unsettled_legs := v_unsettled_legs + 1;
                    CONTINUE;
                END CASE;
                
                UPDATE accumulator_legs
                SET status = CASE WHEN leg_won THEN 'won' ELSE 'lost' END,
                    settled_at = now()
                WHERE id = leg_record.id;
                
                IF NOT leg_won THEN
                  v_any_leg_lost := true;
                  v_all_legs_won := false;
                END IF;
              ELSE
                v_unsettled_legs := v_unsettled_legs + 1;
              END IF;
            END;
            
          ELSIF leg_record.sport_type = 'racing' AND leg_record.race_id IS NOT NULL THEN
            DECLARE
              race_data RECORD;
              winning_runner uuid;
              bet_runner uuid;
              leg_won boolean := false;
            BEGIN
              SELECT * INTO race_data
              FROM races
              WHERE id = leg_record.race_id::uuid;
              
              IF race_data.status = 'result' THEN
                SELECT id INTO winning_runner
                FROM race_runners
                WHERE race_id = leg_record.race_id::uuid
                  AND finish_position = 1
                LIMIT 1;
                
                SELECT runner_id INTO bet_runner
                FROM race_bets
                WHERE race_id = leg_record.race_id::uuid
                  AND selection = leg_record.selection
                LIMIT 1;
                
                IF bet_runner IS NULL THEN
                  SELECT id INTO bet_runner
                  FROM race_runners
                  WHERE race_id = leg_record.race_id::uuid
                    AND horse_name = leg_record.selection
                  LIMIT 1;
                END IF;
                
                leg_won := (bet_runner IS NOT NULL AND winning_runner IS NOT NULL AND bet_runner = winning_runner);
                
                UPDATE accumulator_legs
                SET status = CASE WHEN leg_won THEN 'won' ELSE 'lost' END,
                    settled_at = now()
                WHERE id = leg_record.id;
                
                IF NOT leg_won THEN
                  v_any_leg_lost := true;
                  v_all_legs_won := false;
                END IF;
              ELSE
                v_unsettled_legs := v_unsettled_legs + 1;
              END IF;
            END;
          ELSE
            v_unsettled_legs := v_unsettled_legs + 1;
          END IF;
        ELSIF leg_record.status = 'won' THEN
          NULL;
        END IF;
      END LOOP;
      
      IF v_unsettled_legs = 0 THEN
        IF v_any_leg_lost THEN
          UPDATE accumulator_bets
          SET status = 'lost', settled_at = now()
          WHERE id = acc_record.id;
          v_accumulators_lost := v_accumulators_lost + 1;
        ELSIF v_all_legs_won THEN
          UPDATE accumulator_bets
          SET status = 'won', settled_at = now()
          WHERE id = acc_record.id;
          
          UPDATE user_wallets
          SET token_balance = token_balance + acc_record.potential_return,
              total_earned = total_earned + acc_record.potential_return,
              updated_at = now()
          WHERE user_id = acc_record.user_id;
          
          INSERT INTO token_transactions (user_id, transaction_type, amount, description)
          VALUES (
            acc_record.user_id,
            'bet_won',
            acc_record.potential_return,
            'Won accumulator bet'
          );
          
          v_accumulators_won := v_accumulators_won + 1;
          v_total_payout := v_total_payout + acc_record.potential_return;
        END IF;
        v_accumulators_processed := v_accumulators_processed + 1;
      END IF;
      
    EXCEPTION WHEN OTHERS THEN
      v_errors := array_append(v_errors, 
        'Accumulator ' || acc_record.id || ': ' || SQLERRM
      );
    END;
  END LOOP;
  
  RETURN jsonb_build_object(
    'success', true,
    'accumulators_processed', v_accumulators_processed,
    'accumulators_won', v_accumulators_won,
    'accumulators_lost', v_accumulators_lost,
    'total_payout_tokens', v_total_payout,
    'errors', v_errors,
    'processed_at', now()
  );
END;
$$;

CREATE OR REPLACE FUNCTION settle_soccer_bets_comprehensive(p_fixture_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  fixture_record RECORD;
  bet_record RECORD;
  is_winner boolean;
  v_bets_settled integer := 0;
  v_winning_bets integer := 0;
  v_losing_bets integer := 0;
  v_total_payout bigint := 0;
BEGIN
  SELECT * INTO fixture_record
  FROM soccer_fixtures
  WHERE id = p_fixture_id;
  
  IF fixture_record IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Fixture not found');
  END IF;
  
  IF fixture_record.status != 'finished' OR fixture_record.home_score IS NULL OR fixture_record.away_score IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Fixture not finished or scores not available');
  END IF;
  
  FOR bet_record IN
    SELECT * FROM soccer_bets
    WHERE fixture_id = p_fixture_id AND status = 'pending'
  LOOP
    is_winner := false;

    CASE bet_record.market_type
      WHEN 'match_winner' THEN
        CASE bet_record.selection
          WHEN 'home' THEN is_winner := fixture_record.home_score > fixture_record.away_score;
          WHEN 'away' THEN is_winner := fixture_record.away_score > fixture_record.home_score;
          WHEN 'draw' THEN is_winner := fixture_record.home_score = fixture_record.away_score;
        END CASE;
      WHEN 'over_under_2.5' THEN
        is_winner := CASE 
          WHEN bet_record.selection = 'over' THEN (fixture_record.home_score + fixture_record.away_score) > 2.5
          ELSE (fixture_record.home_score + fixture_record.away_score) < 2.5
        END;
      WHEN 'both_teams_score' THEN
        is_winner := CASE 
          WHEN bet_record.selection = 'yes' THEN fixture_record.home_score > 0 AND fixture_record.away_score > 0
          ELSE fixture_record.home_score = 0 OR fixture_record.away_score = 0
        END;
      WHEN 'double_chance' THEN
        CASE bet_record.selection
          WHEN 'home_draw' THEN is_winner := fixture_record.home_score >= fixture_record.away_score;
          WHEN 'away_draw' THEN is_winner := fixture_record.away_score >= fixture_record.home_score;
          WHEN 'home_away' THEN is_winner := fixture_record.home_score != fixture_record.away_score;
        END CASE;
      WHEN 'btts_and_result' THEN
        DECLARE
          btts boolean := fixture_record.home_score > 0 AND fixture_record.away_score > 0;
          home_win boolean := fixture_record.home_score > fixture_record.away_score;
          away_win boolean := fixture_record.away_score > fixture_record.home_score;
          is_draw boolean := fixture_record.home_score = fixture_record.away_score;
        BEGIN
          CASE bet_record.selection
            WHEN 'home_yes' THEN is_winner := home_win AND btts;
            WHEN 'home_no' THEN is_winner := home_win AND NOT btts;
            WHEN 'away_yes' THEN is_winner := away_win AND btts;
            WHEN 'away_no' THEN is_winner := away_win AND NOT btts;
            WHEN 'draw_yes' THEN is_winner := is_draw AND btts;
            WHEN 'draw_no' THEN is_winner := is_draw AND NOT btts;
          END CASE;
        END;
    END CASE;

    IF is_winner THEN
      UPDATE soccer_bets SET status = 'won', settled_at = now() WHERE id = bet_record.id;
      
      UPDATE user_wallets
      SET token_balance = token_balance + bet_record.potential_return,
          total_earned = total_earned + bet_record.potential_return,
          updated_at = now()
      WHERE user_id = bet_record.user_id;
      
      INSERT INTO token_transactions (user_id, transaction_type, amount, description)
      VALUES (
        bet_record.user_id, 
        'bet_won', 
        bet_record.potential_return, 
        'Won soccer bet - ' || fixture_record.home_team || ' vs ' || fixture_record.away_team
      );
      
      v_winning_bets := v_winning_bets + 1;
      v_total_payout := v_total_payout + bet_record.potential_return;
    ELSE
      UPDATE soccer_bets SET status = 'lost', settled_at = now() WHERE id = bet_record.id;
      v_losing_bets := v_losing_bets + 1;
    END IF;
    
    v_bets_settled := v_bets_settled + 1;
  END LOOP;
  
  RETURN jsonb_build_object(
    'success', true,
    'fixture_id', p_fixture_id,
    'bets_settled', v_bets_settled,
    'winning_bets', v_winning_bets,
    'losing_bets', v_losing_bets,
    'total_payout', v_total_payout
  );
END;
$$;

COMMENT ON FUNCTION settle_all_ready_accumulators() IS 'Settles all pending accumulators. Fixed: uses correct market types (over_under_2.5, both_teams_score).';
COMMENT ON FUNCTION settle_soccer_bets_comprehensive(uuid) IS 'Comprehensive soccer bet settlement. Fixed: uses correct market types (over_under_2.5, both_teams_score).';

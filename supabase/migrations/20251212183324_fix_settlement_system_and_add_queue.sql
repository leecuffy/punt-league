/*
  # Fix Settlement System and Add Queue with Auto-Retry

  ## Summary
  This migration fixes critical bugs in the settlement system and adds a queue-based
  retry mechanism to prevent bets from getting stuck.

  ## Fixes
  1. **reprocess_finished_races()** - Fixed column name from `finishing_position` to `finish_position`
  2. **reprocess_finished_races()** - Fixed variable type from `integer` to `uuid` for winner lookup
  3. **settle_soccer_bets()** - Added total_earned tracking and token transactions for consistency
  4. **settle_all_ready_accumulators()** - New function to settle accumulators with all legs resolved

  ## New Tables
  1. **settlement_queue** - Queue for events needing settlement with retry support
  2. **settlement_alerts** - Track settlement failures for monitoring

  ## New Functions
  1. **settle_all_ready_accumulators()** - Settles accumulators where all legs are resolved
  2. **queue_event_for_settlement()** - Adds event to settlement queue
  3. **process_settlement_queue()** - Processes queued events with retry logic

  ## Security
  - All new tables have RLS enabled
  - Only authenticated admins can manage settlement queue
*/

-- First, fix the reprocess_finished_races function with correct column name and type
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
          'Race ' || race_record.id || ': No winner found (no runner with finish_position=1)'
        );
        CONTINUE;
      END IF;
      
      FOR bet_record IN
        SELECT * FROM race_bets
        WHERE race_id = race_record.id
          AND status = 'pending'
      LOOP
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
            'payout', CASE WHEN is_winner THEN bet_record.potential_return ELSE 0 END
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

-- Create function to settle all ready accumulators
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
    SELECT ab.*
    FROM accumulator_bets ab
    WHERE ab.status = 'pending'
  LOOP
    BEGIN
      v_all_legs_won := true;
      v_any_leg_lost := false;
      v_unsettled_legs := 0;
      
      FOR leg_record IN
        SELECT * FROM accumulator_legs
        WHERE accumulator_id = acc_record.id
      LOOP
        IF leg_record.status = 'pending' THEN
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
                  WHEN 'over_under_2_5' THEN
                    leg_won := CASE 
                      WHEN leg_record.selection = 'over' THEN (fixture_data.home_score + fixture_data.away_score) > 2.5
                      ELSE (fixture_data.home_score + fixture_data.away_score) < 2.5
                    END;
                  WHEN 'btts' THEN
                    leg_won := CASE 
                      WHEN leg_record.selection = 'yes' THEN fixture_data.home_score > 0 AND fixture_data.away_score > 0
                      ELSE fixture_data.home_score = 0 OR fixture_data.away_score = 0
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
                  AND user_id = acc_record.user_id
                LIMIT 1;
                
                IF winning_runner IS NOT NULL THEN
                  leg_won := (bet_runner = winning_runner);
                  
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
              ELSE
                v_unsettled_legs := v_unsettled_legs + 1;
              END IF;
            END;
          ELSE
            v_unsettled_legs := v_unsettled_legs + 1;
          END IF;
        ELSIF leg_record.status = 'lost' THEN
          v_any_leg_lost := true;
          v_all_legs_won := false;
        ELSIF leg_record.status = 'won' THEN
          NULL;
        ELSE
          v_unsettled_legs := v_unsettled_legs + 1;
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
          SET 
            token_balance = token_balance + acc_record.potential_return,
            total_earned = total_earned + acc_record.potential_return,
            updated_at = now()
          WHERE user_id = acc_record.user_id;
          
          INSERT INTO token_transactions (
            user_id,
            transaction_type,
            amount,
            description
          ) VALUES (
            acc_record.user_id,
            'bet_won',
            acc_record.potential_return,
            'Won accumulator bet - ' || acc_record.leg_count || ' legs @ ' || acc_record.adjusted_odds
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

-- Create settlement queue table
CREATE TABLE IF NOT EXISTS settlement_queue (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_type text NOT NULL CHECK (event_type IN ('soccer', 'racing', 'accumulator')),
  event_id text NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'completed', 'failed')),
  attempts integer NOT NULL DEFAULT 0,
  max_attempts integer NOT NULL DEFAULT 5,
  last_error text,
  next_retry_at timestamptz DEFAULT now(),
  created_at timestamptz DEFAULT now(),
  processed_at timestamptz,
  UNIQUE(event_type, event_id)
);

ALTER TABLE settlement_queue ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage settlement queue"
  ON settlement_queue FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM admin_users
      WHERE admin_users.user_id = auth.uid()
    )
  );

CREATE INDEX IF NOT EXISTS idx_settlement_queue_status ON settlement_queue(status, next_retry_at);
CREATE INDEX IF NOT EXISTS idx_settlement_queue_event ON settlement_queue(event_type, event_id);

-- Create settlement alerts table
CREATE TABLE IF NOT EXISTS settlement_alerts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  alert_type text NOT NULL CHECK (alert_type IN ('failure', 'stuck', 'backlog', 'recovery')),
  severity text NOT NULL DEFAULT 'warning' CHECK (severity IN ('info', 'warning', 'critical')),
  message text NOT NULL,
  metadata jsonb DEFAULT '{}',
  acknowledged boolean DEFAULT false,
  acknowledged_by uuid REFERENCES auth.users(id),
  acknowledged_at timestamptz,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE settlement_alerts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage settlement alerts"
  ON settlement_alerts FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM admin_users
      WHERE admin_users.user_id = auth.uid()
    )
  );

-- Function to queue event for settlement
CREATE OR REPLACE FUNCTION queue_event_for_settlement(
  p_event_type text,
  p_event_id text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_queue_id uuid;
BEGIN
  INSERT INTO settlement_queue (event_type, event_id, status, next_retry_at)
  VALUES (p_event_type, p_event_id, 'pending', now())
  ON CONFLICT (event_type, event_id) 
  DO UPDATE SET 
    status = CASE 
      WHEN settlement_queue.status IN ('completed', 'failed') THEN 'pending'
      ELSE settlement_queue.status
    END,
    attempts = CASE 
      WHEN settlement_queue.status IN ('completed', 'failed') THEN 0
      ELSE settlement_queue.attempts
    END,
    next_retry_at = now()
  RETURNING id INTO v_queue_id;
  
  RETURN v_queue_id;
END;
$$;

-- Helper function to settle a single race by ID
CREATE OR REPLACE FUNCTION settle_race_by_id(p_race_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  race_data RECORD;
  bet_record RECORD;
  winning_runner_id uuid;
  is_winner boolean;
  v_settled integer := 0;
  v_won integer := 0;
  v_lost integer := 0;
  v_payout bigint := 0;
BEGIN
  SELECT * INTO race_data FROM races WHERE id = p_race_id;
  
  IF race_data IS NULL OR race_data.status != 'result' THEN
    RETURN jsonb_build_object('success', false, 'error', 'Race not found or not finished');
  END IF;
  
  SELECT id INTO winning_runner_id
  FROM race_runners
  WHERE race_id = p_race_id AND finish_position = 1
  LIMIT 1;
  
  IF winning_runner_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'No winner found for race');
  END IF;
  
  FOR bet_record IN
    SELECT * FROM race_bets
    WHERE race_id = p_race_id AND status = 'pending'
  LOOP
    is_winner := (bet_record.runner_id = winning_runner_id);
    
    IF is_winner THEN
      UPDATE race_bets SET status = 'won', settled_at = now() WHERE id = bet_record.id;
      
      UPDATE user_wallets
      SET token_balance = token_balance + bet_record.potential_return,
          total_earned = total_earned + bet_record.potential_return,
          updated_at = now()
      WHERE user_id = bet_record.user_id;
      
      INSERT INTO token_transactions (user_id, transaction_type, amount, description)
      VALUES (bet_record.user_id, 'bet_won', bet_record.potential_return, 'Won race bet - ' || race_data.race_name);
      
      v_won := v_won + 1;
      v_payout := v_payout + bet_record.potential_return;
    ELSE
      UPDATE race_bets SET status = 'lost', settled_at = now() WHERE id = bet_record.id;
      v_lost := v_lost + 1;
    END IF;
    
    v_settled := v_settled + 1;
  END LOOP;
  
  RETURN jsonb_build_object(
    'success', true,
    'settled', v_settled,
    'won', v_won,
    'lost', v_lost,
    'payout', v_payout
  );
END;
$$;

-- Function to process settlement queue
CREATE OR REPLACE FUNCTION process_settlement_queue()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  queue_item RECORD;
  v_processed integer := 0;
  v_succeeded integer := 0;
  v_failed integer := 0;
  v_errors text[] := ARRAY[]::text[];
  v_result jsonb;
BEGIN
  FOR queue_item IN
    SELECT * FROM settlement_queue
    WHERE status IN ('pending', 'failed')
      AND attempts < max_attempts
      AND next_retry_at <= now()
    ORDER BY created_at
    LIMIT 50
    FOR UPDATE SKIP LOCKED
  LOOP
    BEGIN
      UPDATE settlement_queue
      SET status = 'processing', attempts = attempts + 1
      WHERE id = queue_item.id;
      
      CASE queue_item.event_type
        WHEN 'soccer' THEN
          PERFORM settle_soccer_bets(queue_item.event_id::integer);
        WHEN 'racing' THEN
          PERFORM settle_race_by_id(queue_item.event_id::uuid);
        WHEN 'accumulator' THEN
          PERFORM settle_all_ready_accumulators();
      END CASE;
      
      UPDATE settlement_queue
      SET status = 'completed', processed_at = now(), last_error = NULL
      WHERE id = queue_item.id;
      
      v_succeeded := v_succeeded + 1;
      
    EXCEPTION WHEN OTHERS THEN
      UPDATE settlement_queue
      SET 
        status = CASE 
          WHEN attempts >= max_attempts THEN 'failed' 
          ELSE 'pending' 
        END,
        last_error = SQLERRM,
        next_retry_at = now() + (power(2, attempts) * interval '1 minute')
      WHERE id = queue_item.id;
      
      v_errors := array_append(v_errors, 
        queue_item.event_type || ':' || queue_item.event_id || ' - ' || SQLERRM
      );
      v_failed := v_failed + 1;
      
      IF queue_item.attempts >= queue_item.max_attempts - 1 THEN
        INSERT INTO settlement_alerts (alert_type, severity, message, metadata)
        VALUES (
          'failure',
          'critical',
          'Settlement failed after max retries: ' || queue_item.event_type || ' ' || queue_item.event_id,
          jsonb_build_object(
            'event_type', queue_item.event_type,
            'event_id', queue_item.event_id,
            'attempts', queue_item.attempts + 1,
            'last_error', SQLERRM
          )
        );
      END IF;
    END;
    
    v_processed := v_processed + 1;
  END LOOP;
  
  RETURN jsonb_build_object(
    'success', true,
    'processed', v_processed,
    'succeeded', v_succeeded,
    'failed', v_failed,
    'errors', v_errors,
    'processed_at', now()
  );
END;
$$;

-- Trigger to auto-queue finished soccer fixtures
CREATE OR REPLACE FUNCTION trigger_queue_finished_fixture()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  IF NEW.status = 'finished' AND NEW.home_score IS NOT NULL AND NEW.away_score IS NOT NULL THEN
    IF OLD.status IS NULL OR OLD.status != 'finished' THEN
      PERFORM queue_event_for_settlement('soccer', NEW.id::text);
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_queue_finished_fixture ON soccer_fixtures;
CREATE TRIGGER trg_queue_finished_fixture
  AFTER INSERT OR UPDATE OF status, home_score, away_score ON soccer_fixtures
  FOR EACH ROW
  EXECUTE FUNCTION trigger_queue_finished_fixture();

-- Trigger to auto-queue finished races
CREATE OR REPLACE FUNCTION trigger_queue_finished_race()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  IF NEW.status = 'result' THEN
    IF OLD.status IS NULL OR OLD.status != 'result' THEN
      PERFORM queue_event_for_settlement('racing', NEW.id::text);
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_queue_finished_race ON races;
CREATE TRIGGER trg_queue_finished_race
  AFTER INSERT OR UPDATE OF status ON races
  FOR EACH ROW
  EXECUTE FUNCTION trigger_queue_finished_race();

-- Update settle_soccer_bets to track total_earned and log transactions
CREATE OR REPLACE FUNCTION settle_soccer_bets(p_fixture_id integer)
RETURNS TABLE(settled_count integer, winning_bets integer, losing_bets integer, total_payout bigint)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  fixture_record RECORD;
  bet_record RECORD;
  is_winner boolean;
  v_settled integer := 0;
  v_won integer := 0;
  v_lost integer := 0;
  v_payout bigint := 0;
BEGIN
  SELECT * INTO fixture_record
  FROM soccer_fixtures
  WHERE id = p_fixture_id;

  IF fixture_record IS NULL THEN
    RAISE EXCEPTION 'Fixture not found: %', p_fixture_id;
  END IF;

  IF fixture_record.status != 'finished' OR fixture_record.home_score IS NULL OR fixture_record.away_score IS NULL THEN
    RAISE EXCEPTION 'Fixture not finished or scores not available';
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
      WHEN 'over_under_2_5' THEN
        is_winner := CASE 
          WHEN bet_record.selection = 'over' THEN (fixture_record.home_score + fixture_record.away_score) > 2.5
          ELSE (fixture_record.home_score + fixture_record.away_score) < 2.5
        END;
      WHEN 'btts' THEN
        is_winner := CASE 
          WHEN bet_record.selection = 'yes' THEN fixture_record.home_score > 0 AND fixture_record.away_score > 0
          ELSE fixture_record.home_score = 0 OR fixture_record.away_score = 0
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
      
      v_won := v_won + 1;
      v_payout := v_payout + bet_record.potential_return;
    ELSE
      UPDATE soccer_bets SET status = 'lost', settled_at = now() WHERE id = bet_record.id;
      v_lost := v_lost + 1;
    END IF;

    v_settled := v_settled + 1;
  END LOOP;

  PERFORM settle_all_ready_accumulators();

  settled_count := v_settled;
  winning_bets := v_won;
  losing_bets := v_lost;
  total_payout := v_payout;
  
  RETURN NEXT;
END;
$$;

-- Add comments
COMMENT ON FUNCTION settle_all_ready_accumulators() IS 'Settles all accumulator bets where all legs have been resolved';
COMMENT ON FUNCTION queue_event_for_settlement(text, text) IS 'Adds an event to the settlement queue for processing';
COMMENT ON FUNCTION process_settlement_queue() IS 'Processes pending items in the settlement queue with retry logic';
COMMENT ON TABLE settlement_queue IS 'Queue for events needing settlement with automatic retry support';
COMMENT ON TABLE settlement_alerts IS 'Alerts for settlement failures and issues requiring attention';

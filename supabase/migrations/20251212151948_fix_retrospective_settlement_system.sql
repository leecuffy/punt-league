/*
  # Create Retrospective Settlement System

  ## Summary
  Creates functions to re-process already-finished events that have pending bets.
  This handles cases where events finished but settlement failed or didn't run.

  ## New Functions
  
  1. **reprocess_finished_fixtures()** - Finds finished soccer fixtures with pending bets and settles them
  2. **reprocess_finished_races()** - Finds finished races with pending bets and settles them
  3. **get_stuck_bets_report()** - Diagnostic report of bets stuck in pending status
  
  ## Usage
  - Run `SELECT reprocess_finished_fixtures();` to settle old soccer bets
  - Run `SELECT reprocess_finished_races();` to settle old racing bets
  - Run `SELECT get_stuck_bets_report();` to see what's stuck
  
  ## Impact
  - Rescues bets that were placed on events that finished without settlement
  - Ensures no bets are permanently stuck in pending status
  - Safe to run multiple times (idempotent)
*/

-- Function to reprocess finished soccer fixtures with pending bets
CREATE OR REPLACE FUNCTION reprocess_finished_fixtures()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  fixture_record RECORD;
  v_fixtures_processed integer := 0;
  v_total_bets_settled integer := 0;
  v_total_winning_bets integer := 0;
  v_total_losing_bets integer := 0;
  v_total_payout bigint := 0;
  v_errors text[] := ARRAY[]::text[];
  settlement_result RECORD;
BEGIN
  -- Find all finished fixtures that have pending bets
  FOR fixture_record IN
    SELECT DISTINCT f.id, f.home_team, f.away_team, f.status
    FROM soccer_fixtures f
    INNER JOIN soccer_bets b ON b.fixture_id = f.id
    WHERE f.status = 'finished'
      AND b.status = 'pending'
      AND f.home_score IS NOT NULL
      AND f.away_score IS NOT NULL
    ORDER BY f.start_time
  LOOP
    BEGIN
      -- Call the settlement function
      SELECT * INTO settlement_result
      FROM settle_soccer_bets(fixture_record.id);
      
      -- Accumulate results
      v_fixtures_processed := v_fixtures_processed + 1;
      v_total_bets_settled := v_total_bets_settled + COALESCE(settlement_result.settled_count, 0);
      v_total_winning_bets := v_total_winning_bets + COALESCE(settlement_result.winning_bets, 0);
      v_total_losing_bets := v_total_losing_bets + COALESCE(settlement_result.losing_bets, 0);
      v_total_payout := v_total_payout + COALESCE(settlement_result.total_payout, 0);
      
    EXCEPTION WHEN OTHERS THEN
      v_errors := array_append(v_errors, 
        'Fixture ' || fixture_record.id || ' (' || fixture_record.home_team || ' vs ' || fixture_record.away_team || '): ' || SQLERRM
      );
    END;
  END LOOP;
  
  -- Return summary
  RETURN jsonb_build_object(
    'success', true,
    'fixtures_processed', v_fixtures_processed,
    'total_bets_settled', v_total_bets_settled,
    'winning_bets', v_total_winning_bets,
    'losing_bets', v_total_losing_bets,
    'total_payout_tokens', v_total_payout,
    'errors', v_errors,
    'processed_at', now()
  );
END;
$$;

-- Function to reprocess finished races with pending bets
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
  winning_runner_id integer;
  is_winner boolean;
BEGIN
  -- Find all finished races that have pending bets
  FOR race_record IN
    SELECT DISTINCT r.id, r.race_name, r.status
    FROM races r
    INNER JOIN race_bets b ON b.race_id = r.id
    WHERE r.status = 'result'
      AND b.status = 'pending'
    ORDER BY r.start_time
  LOOP
    BEGIN
      -- Get the winning runner
      SELECT runner_id INTO winning_runner_id
      FROM race_runners
      WHERE race_id = race_record.id
        AND finishing_position = 1
      LIMIT 1;
      
      IF winning_runner_id IS NULL THEN
        v_errors := array_append(v_errors, 
          'Race ' || race_record.id || ': No winner found'
        );
        CONTINUE;
      END IF;
      
      -- Process each pending bet for this race
      FOR bet_record IN
        SELECT * FROM race_bets
        WHERE race_id = race_record.id
          AND status = 'pending'
      LOOP
        is_winner := (bet_record.runner_id = winning_runner_id);
        
        IF is_winner THEN
          -- Update bet status to won
          UPDATE race_bets
          SET status = 'won', settled_at = now()
          WHERE id = bet_record.id;
          
          -- Credit winnings to user wallet
          UPDATE user_wallets
          SET 
            token_balance = token_balance + bet_record.potential_return,
            total_earned = total_earned + bet_record.potential_return,
            updated_at = now()
          WHERE user_id = bet_record.user_id;
          
          -- Log transaction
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
          -- Update bet status to lost
          UPDATE race_bets
          SET status = 'lost', settled_at = now()
          WHERE id = bet_record.id;
          
          v_total_losing_bets := v_total_losing_bets + 1;
        END IF;
        
        v_total_bets_settled := v_total_bets_settled + 1;
        
        -- Track analytics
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
  
  -- Return summary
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

-- Function to get a diagnostic report of stuck bets
CREATE OR REPLACE FUNCTION get_stuck_bets_report()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_stuck_soccer_bets integer;
  v_stuck_race_bets integer;
  v_stuck_accumulator_bets integer;
  v_finished_fixtures_with_pending_bets integer;
  v_finished_races_with_pending_bets integer;
  v_oldest_stuck_soccer_bet timestamptz;
  v_oldest_stuck_race_bet timestamptz;
  v_total_tokens_locked bigint;
BEGIN
  -- Count stuck soccer bets on finished fixtures
  SELECT COUNT(*), MIN(b.placed_at)
  INTO v_stuck_soccer_bets, v_oldest_stuck_soccer_bet
  FROM soccer_bets b
  INNER JOIN soccer_fixtures f ON f.id = b.fixture_id
  WHERE b.status = 'pending'
    AND f.status = 'finished'
    AND f.home_score IS NOT NULL
    AND f.away_score IS NOT NULL;
  
  -- Count finished fixtures with pending bets
  SELECT COUNT(DISTINCT f.id)
  INTO v_finished_fixtures_with_pending_bets
  FROM soccer_fixtures f
  INNER JOIN soccer_bets b ON b.fixture_id = f.id
  WHERE f.status = 'finished'
    AND b.status = 'pending'
    AND f.home_score IS NOT NULL
    AND f.away_score IS NOT NULL;
  
  -- Count stuck race bets on finished races
  SELECT COUNT(*), MIN(b.placed_at)
  INTO v_stuck_race_bets, v_oldest_stuck_race_bet
  FROM race_bets b
  INNER JOIN races r ON r.id = b.race_id
  WHERE b.status = 'pending'
    AND r.status = 'result';
  
  -- Count finished races with pending bets
  SELECT COUNT(DISTINCT r.id)
  INTO v_finished_races_with_pending_bets
  FROM races r
  INNER JOIN race_bets b ON b.race_id = r.id
  WHERE r.status = 'result'
    AND b.status = 'pending';
  
  -- Count stuck accumulator bets
  SELECT COUNT(*)
  INTO v_stuck_accumulator_bets
  FROM accumulator_bets
  WHERE status = 'pending'
    AND created_at < now() - interval '2 hours';
  
  -- Calculate total tokens locked in stuck bets
  SELECT 
    COALESCE(SUM(stake), 0) + COALESCE(SUM(stake_tokens), 0) + COALESCE(SUM(total_stake), 0)
  INTO v_total_tokens_locked
  FROM (
    SELECT stake::bigint FROM soccer_bets sb
    INNER JOIN soccer_fixtures f ON f.id = sb.fixture_id
    WHERE sb.status = 'pending' AND f.status = 'finished'
    UNION ALL
    SELECT stake_tokens FROM race_bets rb
    INNER JOIN races r ON r.id = rb.race_id
    WHERE rb.status = 'pending' AND r.status = 'result'
    UNION ALL
    SELECT total_stake::bigint FROM accumulator_bets
    WHERE status = 'pending' AND created_at < now() - interval '2 hours'
  ) AS all_stakes;
  
  RETURN jsonb_build_object(
    'report_generated_at', now(),
    'stuck_bets', jsonb_build_object(
      'soccer', v_stuck_soccer_bets,
      'racing', v_stuck_race_bets,
      'accumulator', v_stuck_accumulator_bets,
      'total', v_stuck_soccer_bets + v_stuck_race_bets + v_stuck_accumulator_bets
    ),
    'affected_events', jsonb_build_object(
      'finished_fixtures', v_finished_fixtures_with_pending_bets,
      'finished_races', v_finished_races_with_pending_bets
    ),
    'oldest_stuck_bet', jsonb_build_object(
      'soccer', v_oldest_stuck_soccer_bet,
      'racing', v_oldest_stuck_race_bet,
      'hours_ago', EXTRACT(EPOCH FROM (now() - LEAST(
        COALESCE(v_oldest_stuck_soccer_bet, now()),
        COALESCE(v_oldest_stuck_race_bet, now())
      ))) / 3600
    ),
    'tokens_locked_in_stuck_bets', v_total_tokens_locked,
    'recommended_actions', jsonb_build_array(
      'Run reprocess_finished_fixtures() to settle stuck soccer bets',
      'Run reprocess_finished_races() to settle stuck racing bets',
      'Check if pg_cron is enabled and cron jobs are running',
      'Review settlement_job_logs for errors'
    )
  );
END;
$$;

-- Add helpful comments
COMMENT ON FUNCTION reprocess_finished_fixtures() IS 'Reprocesses all finished soccer fixtures that have pending bets. Safe to run multiple times.';
COMMENT ON FUNCTION reprocess_finished_races() IS 'Reprocesses all finished races that have pending bets. Safe to run multiple times.';
COMMENT ON FUNCTION get_stuck_bets_report() IS 'Diagnostic report showing all bets stuck in pending status on finished events';

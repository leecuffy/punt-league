/*
  # Fix Accumulator Settlement to Use user_wallets

  1. Changes
    - Update the `update_accumulator_settled_count` function to credit winnings to `user_wallets` instead of `user_profiles`
    - Use proper wallet update that includes total_earned tracking

  2. Security
    - Function runs with SECURITY DEFINER to bypass RLS
    - Properly updates wallet balance and earnings
*/

-- Function to update settled legs count and settle accumulator when complete
CREATE OR REPLACE FUNCTION update_accumulator_settled_count()
RETURNS TRIGGER AS $$
DECLARE
  settled_count integer;
  total_legs integer;
  all_won boolean;
  any_lost boolean;
  bet_user_id uuid;
  bet_return numeric;
BEGIN
  -- Count settled legs and check win/loss status
  SELECT 
    COUNT(*) FILTER (WHERE status IN ('won', 'lost', 'void')),
    COUNT(*),
    BOOL_AND(status IN ('won', 'void')),
    BOOL_OR(status = 'lost')
  INTO settled_count, total_legs, all_won, any_lost
  FROM accumulator_legs
  WHERE accumulator_id = NEW.accumulator_id;

  -- Update the count
  UPDATE accumulator_bets
  SET settled_legs_count = settled_count
  WHERE id = NEW.accumulator_id;

  -- If any leg lost, settle accumulator as lost
  IF any_lost THEN
    UPDATE accumulator_bets
    SET status = 'lost',
        actual_return = 0,
        settled_at = now()
    WHERE id = NEW.accumulator_id AND status = 'pending';
  -- If all legs settled and all won (or void), settle as won
  ELSIF settled_count = total_legs AND all_won THEN
    -- Get user_id and return amount before updating
    SELECT user_id, potential_return 
    INTO bet_user_id, bet_return
    FROM accumulator_bets
    WHERE id = NEW.accumulator_id AND status = 'pending';

    -- Only proceed if we found a pending bet
    IF bet_user_id IS NOT NULL THEN
      -- Update accumulator bet as won
      UPDATE accumulator_bets
      SET status = 'won',
          actual_return = bet_return,
          settled_at = now()
      WHERE id = NEW.accumulator_id AND status = 'pending';
      
      -- Credit the user's wallet with proper tracking
      UPDATE user_wallets
      SET 
        token_balance = token_balance + bet_return,
        total_earned = total_earned + bet_return,
        updated_at = now()
      WHERE user_id = bet_user_id;

      -- Record the transaction
      INSERT INTO token_transactions (user_id, transaction_type, amount, description, metadata)
      VALUES (
        bet_user_id,
        'bet_won',
        bet_return,
        'Accumulator bet won',
        jsonb_build_object('accumulator_id', NEW.accumulator_id, 'legs', total_legs)
      );
    END IF;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

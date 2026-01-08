/*
  # Fix Accumulator Settlement Wallet Bug

  ## Critical Bug Fix
  The accumulator settlement trigger was crediting winnings to `user_profiles.token_balance`
  instead of `user_wallets.token_balance`, causing winnings to not be reflected in user wallets.

  ## Changes
  1. Update `update_accumulator_settled_count()` function to:
     - Credit winnings to `user_wallets` table instead of `user_profiles`
     - Update both `token_balance` and `total_earned` in user_wallets
     - Add proper token transaction logging for accumulator wins
  
  ## Impact
  - Accumulator winnings will now correctly appear in user wallets
  - Transaction history will properly track accumulator wins
  - Users will see their balance increase when accumulators win
*/

-- Fix the accumulator settlement function to use user_wallets
CREATE OR REPLACE FUNCTION update_accumulator_settled_count()
RETURNS TRIGGER AS $$
DECLARE
  settled_count integer;
  total_legs integer;
  all_won boolean;
  any_lost boolean;
  v_user_id uuid;
  v_total_stake decimal;
  v_potential_return decimal;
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
    -- Get user_id and return amount
    SELECT user_id, total_stake, potential_return
    INTO v_user_id, v_total_stake, v_potential_return
    FROM accumulator_bets
    WHERE id = NEW.accumulator_id;
    
    -- Update accumulator status
    UPDATE accumulator_bets
    SET status = 'won',
        actual_return = v_potential_return,
        settled_at = now()
    WHERE id = NEW.accumulator_id AND status = 'pending';
    
    -- Credit the user's wallet (FIXED: was user_profiles)
    UPDATE user_wallets
    SET 
      token_balance = token_balance + v_potential_return,
      total_earned = total_earned + v_potential_return,
      updated_at = now()
    WHERE user_id = v_user_id;
    
    -- Log the transaction
    INSERT INTO token_transactions (
      user_id,
      transaction_type,
      amount,
      description,
      metadata
    ) VALUES (
      v_user_id,
      'bet_won',
      v_potential_return,
      'Won accumulator bet with ' || total_legs || ' legs',
      jsonb_build_object(
        'accumulator_id', NEW.accumulator_id,
        'total_legs', total_legs,
        'stake', v_total_stake,
        'return', v_potential_return,
        'odds', (v_potential_return / v_total_stake)
      )
    );
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

COMMENT ON FUNCTION update_accumulator_settled_count() IS 'Updates settled leg count and settles accumulator when complete. Credits winnings to user_wallets table.';

/*
  # Create Manual Bet Settlement System for Admin Dispute Resolution

  1. Problem
    - Admins need ability to manually settle disputed bets
    - Must support all bet types: race_bets, soccer_bets, accumulator_bets
    - Need to handle token distribution correctly
    - Must update league leaderboards
    - Should log all manual settlements for audit trail

  2. Solution
    - Create `manual_settlement_logs` table to track all manual actions
    - Create unified function to settle any bet type
    - Handle token refunds/payouts
    - Update league tracking
    - Provide detailed feedback

  3. Security
    - RLS enabled on manual_settlement_logs
    - Only authenticated admins can execute
    - All actions logged with admin user_id
    - Cannot settle already settled bets (prevents double settlement)
*/

-- Create manual settlement logs table
CREATE TABLE IF NOT EXISTS manual_settlement_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_user_id uuid NOT NULL REFERENCES auth.users(id),
  bet_type text NOT NULL CHECK (bet_type IN ('race_bet', 'soccer_bet', 'accumulator_bet')),
  bet_id uuid NOT NULL,
  bet_reference text,
  user_id uuid NOT NULL REFERENCES auth.users(id),
  original_status text NOT NULL,
  new_status text NOT NULL CHECK (new_status IN ('won', 'lost', 'void')),
  original_stake decimal(10,2) NOT NULL,
  payout_amount decimal(10,2),
  reason text,
  created_at timestamptz DEFAULT now()
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_manual_settlement_logs_admin 
  ON manual_settlement_logs(admin_user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_manual_settlement_logs_bet 
  ON manual_settlement_logs(bet_type, bet_id);
CREATE INDEX IF NOT EXISTS idx_manual_settlement_logs_user 
  ON manual_settlement_logs(user_id, created_at DESC);

-- Enable RLS
ALTER TABLE manual_settlement_logs ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Admins can view all manual settlement logs"
  ON manual_settlement_logs FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM admin_users
      WHERE admin_users.user_id = auth.uid()
    )
  );

CREATE POLICY "Admins can insert manual settlement logs"
  ON manual_settlement_logs FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM admin_users
      WHERE admin_users.user_id = auth.uid()
    )
  );

-- Create manual settlement function
CREATE OR REPLACE FUNCTION manually_settle_bet(
  p_bet_type text,
  p_bet_id uuid,
  p_outcome text,
  p_reason text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_admin_id uuid;
  v_user_id uuid;
  v_stake decimal(10,2);
  v_odds decimal(10,2);
  v_current_status text;
  v_bet_reference text;
  v_payout decimal(10,2);
  v_league_id uuid;
  v_result jsonb;
BEGIN
  -- Get admin user ID
  v_admin_id := auth.uid();
  
  -- Verify admin permissions
  IF NOT EXISTS (SELECT 1 FROM admin_users WHERE user_id = v_admin_id) THEN
    RETURN jsonb_build_object(
      'success', false,
      'error', 'Admin permissions required'
    );
  END IF;
  
  -- Validate outcome
  IF p_outcome NOT IN ('won', 'lost', 'void') THEN
    RETURN jsonb_build_object(
      'success', false,
      'error', 'Invalid outcome. Must be won, lost, or void'
    );
  END IF;
  
  -- Handle race_bets
  IF p_bet_type = 'race_bet' THEN
    SELECT user_id, amount, odds, status, bet_reference, league_id
    INTO v_user_id, v_stake, v_odds, v_current_status, v_bet_reference, v_league_id
    FROM race_bets
    WHERE id = p_bet_id;
    
    IF NOT FOUND THEN
      RETURN jsonb_build_object('success', false, 'error', 'Race bet not found');
    END IF;
    
    IF v_current_status IN ('won', 'lost', 'void') THEN
      RETURN jsonb_build_object(
        'success', false,
        'error', 'Bet already settled as ' || v_current_status
      );
    END IF;
    
    -- Calculate payout
    IF p_outcome = 'won' THEN
      v_payout := v_stake * v_odds;
    ELSIF p_outcome = 'void' THEN
      v_payout := v_stake;
    ELSE
      v_payout := 0;
    END IF;
    
    -- Update bet
    UPDATE race_bets
    SET status = p_outcome,
        actual_return = v_payout,
        settled_at = now()
    WHERE id = p_bet_id;
    
    -- Credit tokens if won or void
    IF v_payout > 0 THEN
      UPDATE user_wallets
      SET balance = balance + v_payout
      WHERE user_id = v_user_id;
    END IF;
    
    -- Update league leaderboard if applicable
    IF v_league_id IS NOT NULL THEN
      IF p_outcome = 'won' THEN
        UPDATE league_leaderboards
        SET total_winnings = total_winnings + (v_payout - v_stake),
            total_bets = total_bets + 1,
            winning_bets = winning_bets + 1
        WHERE league_id = v_league_id AND user_id = v_user_id;
      ELSIF p_outcome = 'lost' THEN
        UPDATE league_leaderboards
        SET total_winnings = total_winnings - v_stake,
            total_bets = total_bets + 1,
            losing_bets = losing_bets + 1
        WHERE league_id = v_league_id AND user_id = v_user_id;
      END IF;
    END IF;
  
  -- Handle soccer_bets
  ELSIF p_bet_type = 'soccer_bet' THEN
    SELECT user_id, stake, odds, status, bet_reference, league_id
    INTO v_user_id, v_stake, v_odds, v_current_status, v_bet_reference, v_league_id
    FROM soccer_bets
    WHERE id = p_bet_id;
    
    IF NOT FOUND THEN
      RETURN jsonb_build_object('success', false, 'error', 'Soccer bet not found');
    END IF;
    
    IF v_current_status IN ('won', 'lost', 'void') THEN
      RETURN jsonb_build_object(
        'success', false,
        'error', 'Bet already settled as ' || v_current_status
      );
    END IF;
    
    -- Calculate payout
    IF p_outcome = 'won' THEN
      v_payout := v_stake * v_odds;
    ELSIF p_outcome = 'void' THEN
      v_payout := v_stake;
    ELSE
      v_payout := 0;
    END IF;
    
    -- Update bet
    UPDATE soccer_bets
    SET status = p_outcome,
        actual_return = v_payout,
        settled_at = now()
    WHERE id = p_bet_id;
    
    -- Credit tokens if won or void
    IF v_payout > 0 THEN
      UPDATE user_wallets
      SET balance = balance + v_payout
      WHERE user_id = v_user_id;
    END IF;
    
    -- Update league leaderboard if applicable
    IF v_league_id IS NOT NULL THEN
      IF p_outcome = 'won' THEN
        UPDATE league_leaderboards
        SET total_winnings = total_winnings + (v_payout - v_stake),
            total_bets = total_bets + 1,
            winning_bets = winning_bets + 1
        WHERE league_id = v_league_id AND user_id = v_user_id;
      ELSIF p_outcome = 'lost' THEN
        UPDATE league_leaderboards
        SET total_winnings = total_winnings - v_stake,
            total_bets = total_bets + 1,
            losing_bets = losing_bets + 1
        WHERE league_id = v_league_id AND user_id = v_user_id;
      END IF;
    END IF;
  
  -- Handle accumulator_bets
  ELSIF p_bet_type = 'accumulator_bet' THEN
    SELECT user_id, total_stake, adjusted_odds, status, bet_reference, league_id
    INTO v_user_id, v_stake, v_odds, v_current_status, v_bet_reference, v_league_id
    FROM accumulator_bets
    WHERE id = p_bet_id;
    
    IF NOT FOUND THEN
      RETURN jsonb_build_object('success', false, 'error', 'Accumulator bet not found');
    END IF;
    
    IF v_current_status IN ('won', 'lost', 'void') THEN
      RETURN jsonb_build_object(
        'success', false,
        'error', 'Bet already settled as ' || v_current_status
      );
    END IF;
    
    -- Calculate payout
    IF p_outcome = 'won' THEN
      v_payout := v_stake * v_odds;
    ELSIF p_outcome = 'void' THEN
      v_payout := v_stake;
    ELSE
      v_payout := 0;
    END IF;
    
    -- Update bet
    UPDATE accumulator_bets
    SET status = p_outcome,
        actual_return = v_payout,
        settled_at = now()
    WHERE id = p_bet_id;
    
    -- Credit tokens if won or void
    IF v_payout > 0 THEN
      UPDATE user_wallets
      SET balance = balance + v_payout
      WHERE user_id = v_user_id;
    END IF;
    
    -- Update league leaderboard if applicable
    IF v_league_id IS NOT NULL THEN
      IF p_outcome = 'won' THEN
        UPDATE league_leaderboards
        SET total_winnings = total_winnings + (v_payout - v_stake),
            total_bets = total_bets + 1,
            winning_bets = winning_bets + 1
        WHERE league_id = v_league_id AND user_id = v_user_id;
      ELSIF p_outcome = 'lost' THEN
        UPDATE league_leaderboards
        SET total_winnings = total_winnings - v_stake,
            total_bets = total_bets + 1,
            losing_bets = losing_bets + 1
        WHERE league_id = v_league_id AND user_id = v_user_id;
      END IF;
    END IF;
  
  ELSE
    RETURN jsonb_build_object(
      'success', false,
      'error', 'Invalid bet type. Must be race_bet, soccer_bet, or accumulator_bet'
    );
  END IF;
  
  -- Log the manual settlement
  INSERT INTO manual_settlement_logs (
    admin_user_id,
    bet_type,
    bet_id,
    bet_reference,
    user_id,
    original_status,
    new_status,
    original_stake,
    payout_amount,
    reason
  ) VALUES (
    v_admin_id,
    p_bet_type,
    p_bet_id,
    v_bet_reference,
    v_user_id,
    v_current_status,
    p_outcome,
    v_stake,
    v_payout,
    p_reason
  );
  
  RETURN jsonb_build_object(
    'success', true,
    'bet_reference', v_bet_reference,
    'user_id', v_user_id,
    'original_status', v_current_status,
    'new_status', p_outcome,
    'stake', v_stake,
    'payout', v_payout,
    'tokens_credited', v_payout
  );
END;
$$;

-- Grant execute permission
GRANT EXECUTE ON FUNCTION manually_settle_bet(text, uuid, text, text) TO authenticated;

-- Create function to search bets by reference
CREATE OR REPLACE FUNCTION search_bet_by_reference(p_bet_reference text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_result jsonb;
  v_admin_id uuid;
BEGIN
  -- Get admin user ID and verify permissions
  v_admin_id := auth.uid();
  
  IF NOT EXISTS (SELECT 1 FROM admin_users WHERE user_id = v_admin_id) THEN
    RETURN jsonb_build_object(
      'success', false,
      'error', 'Admin permissions required'
    );
  END IF;
  
  -- Search race_bets
  SELECT jsonb_build_object(
    'success', true,
    'bet_type', 'race_bet',
    'bet_id', rb.id,
    'bet_reference', rb.bet_reference,
    'user_id', rb.user_id,
    'username', up.username,
    'stake', rb.amount,
    'odds', rb.odds,
    'potential_return', rb.potential_return,
    'actual_return', rb.actual_return,
    'status', rb.status,
    'market_type', rb.market_type,
    'selection', rb.runner_name,
    'event_name', r.name,
    'event_start_time', r.start_time,
    'placed_at', rb.placed_at,
    'settled_at', rb.settled_at,
    'league_id', rb.league_id,
    'league_name', l.name
  )
  INTO v_result
  FROM race_bets rb
  JOIN races r ON r.id = rb.race_id
  LEFT JOIN user_profiles up ON up.user_id = rb.user_id
  LEFT JOIN leagues l ON l.id = rb.league_id
  WHERE rb.bet_reference = p_bet_reference;
  
  IF v_result IS NOT NULL THEN
    RETURN v_result;
  END IF;
  
  -- Search soccer_bets
  SELECT jsonb_build_object(
    'success', true,
    'bet_type', 'soccer_bet',
    'bet_id', sb.id,
    'bet_reference', sb.bet_reference,
    'user_id', sb.user_id,
    'username', up.username,
    'stake', sb.stake,
    'odds', sb.odds,
    'potential_return', sb.potential_return,
    'actual_return', sb.actual_return,
    'status', sb.status,
    'market_type', sb.market_type,
    'selection', sb.selection,
    'event_name', sf.home_team || ' vs ' || sf.away_team,
    'event_start_time', sf.start_time,
    'placed_at', sb.placed_at,
    'settled_at', sb.settled_at,
    'league_id', sb.league_id,
    'league_name', l.name
  )
  INTO v_result
  FROM soccer_bets sb
  JOIN soccer_fixtures sf ON sf.id = sb.fixture_id
  LEFT JOIN user_profiles up ON up.user_id = sb.user_id
  LEFT JOIN leagues l ON l.id = sb.league_id
  WHERE sb.bet_reference = p_bet_reference;
  
  IF v_result IS NOT NULL THEN
    RETURN v_result;
  END IF;
  
  -- Search accumulator_bets
  SELECT jsonb_build_object(
    'success', true,
    'bet_type', 'accumulator_bet',
    'bet_id', ab.id,
    'bet_reference', ab.bet_reference,
    'user_id', ab.user_id,
    'username', up.username,
    'stake', ab.total_stake,
    'odds', ab.adjusted_odds,
    'potential_return', ab.potential_return,
    'actual_return', ab.actual_return,
    'status', ab.status,
    'leg_count', ab.leg_count,
    'void_count', ab.void_count,
    'settled_legs_count', ab.settled_legs_count,
    'placed_at', ab.created_at,
    'settled_at', ab.settled_at,
    'league_id', ab.league_id,
    'league_name', l.name,
    'legs', (
      SELECT jsonb_agg(
        jsonb_build_object(
          'sport_type', al.sport_type,
          'market_type', al.market_type,
          'selection', al.selection,
          'odds', al.locked_odds,
          'status', al.status,
          'event_name', al.event_name,
          'is_void', al.is_void
        )
      )
      FROM accumulator_legs al
      WHERE al.accumulator_id = ab.id
    )
  )
  INTO v_result
  FROM accumulator_bets ab
  LEFT JOIN user_profiles up ON up.user_id = ab.user_id
  LEFT JOIN leagues l ON l.id = ab.league_id
  WHERE ab.bet_reference = p_bet_reference;
  
  IF v_result IS NOT NULL THEN
    RETURN v_result;
  END IF;
  
  -- Not found
  RETURN jsonb_build_object(
    'success', false,
    'error', 'Bet not found with reference: ' || p_bet_reference
  );
END;
$$;

-- Grant execute permission
GRANT EXECUTE ON FUNCTION search_bet_by_reference(text) TO authenticated;

/*
  # Create Referral Code Redemption System

  ## Overview
  Adds the ability for users to redeem referral codes and both parties receive token rewards.

  ## Changes

  ### 1. New Function
  - `redeem_referral_code` - allows users to redeem a referral code and awards tokens

  ### 2. Rewards
  - Referrer gets 10 tokens
  - New user (referee) gets 10 tokens
  - Only one redemption allowed per user

  ## Security
  - Function is SECURITY DEFINER to update multiple user wallets
  - Validates referral code exists
  - Prevents self-referral
  - Prevents duplicate redemptions
  - Updates referral counts
*/

-- ========================================
-- CREATE REFERRAL REDEMPTION FUNCTION
-- ========================================

CREATE OR REPLACE FUNCTION redeem_referral_code(p_referral_code text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_referrer_id uuid;
  v_referee_id uuid;
  v_existing_referral_count integer;
  v_reward_amount integer := 10;
BEGIN
  -- Get the current user (referee)
  v_referee_id := auth.uid();
  
  IF v_referee_id IS NULL THEN
    RETURN jsonb_build_object(
      'success', false,
      'message', 'You must be logged in to redeem a referral code'
    );
  END IF;

  -- Check if user has already used a referral code
  SELECT COUNT(*) INTO v_existing_referral_count
  FROM referrals
  WHERE referred_id = v_referee_id;
  
  IF v_existing_referral_count > 0 THEN
    RETURN jsonb_build_object(
      'success', false,
      'message', 'You have already used a referral code'
    );
  END IF;

  -- Find the referrer by code
  SELECT user_id INTO v_referrer_id
  FROM user_referral_codes
  WHERE referral_code = UPPER(p_referral_code);
  
  IF v_referrer_id IS NULL THEN
    RETURN jsonb_build_object(
      'success', false,
      'message', 'Invalid referral code'
    );
  END IF;

  -- Prevent self-referral
  IF v_referrer_id = v_referee_id THEN
    RETURN jsonb_build_object(
      'success', false,
      'message', 'You cannot use your own referral code'
    );
  END IF;

  -- Create the referral record
  INSERT INTO referrals (referrer_id, referred_id, referral_code, reward_claimed)
  VALUES (v_referrer_id, v_referee_id, UPPER(p_referral_code), true);

  -- Award tokens to referrer
  UPDATE user_wallets
  SET 
    token_balance = token_balance + v_reward_amount,
    total_earned = total_earned + v_reward_amount,
    updated_at = now()
  WHERE user_id = v_referrer_id;
  
  INSERT INTO token_transactions (user_id, transaction_type, amount, description, metadata)
  VALUES (
    v_referrer_id,
    'referral_bonus',
    v_reward_amount,
    'Referral bonus for inviting a friend',
    jsonb_build_object('referred_user_id', v_referee_id, 'referral_code', UPPER(p_referral_code))
  );

  -- Award tokens to referee (new user)
  UPDATE user_wallets
  SET 
    token_balance = token_balance + v_reward_amount,
    total_earned = total_earned + v_reward_amount,
    updated_at = now()
  WHERE user_id = v_referee_id;
  
  INSERT INTO token_transactions (user_id, transaction_type, amount, description, metadata)
  VALUES (
    v_referee_id,
    'referral_bonus',
    v_reward_amount,
    'Welcome bonus for using a referral code',
    jsonb_build_object('referrer_user_id', v_referrer_id, 'referral_code', UPPER(p_referral_code))
  );

  -- Update referral count for referrer
  UPDATE user_referral_codes
  SET total_referrals = total_referrals + 1
  WHERE user_id = v_referrer_id;

  RETURN jsonb_build_object(
    'success', true,
    'message', 'Referral code redeemed successfully! You both received ' || v_reward_amount || ' tokens!',
    'tokens_awarded', v_reward_amount
  );
END;
$$;

-- Grant execute permission to authenticated users
GRANT EXECUTE ON FUNCTION redeem_referral_code(text) TO authenticated;

-- ========================================
-- CREATE FUNCTION TO CHECK REFERRAL STATUS
-- ========================================

CREATE OR REPLACE FUNCTION get_referral_status()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid;
  v_has_used_code boolean;
  v_referral_code text;
  v_total_referrals integer;
BEGIN
  v_user_id := auth.uid();
  
  IF v_user_id IS NULL THEN
    RETURN jsonb_build_object(
      'success', false,
      'message', 'Not authenticated'
    );
  END IF;

  -- Check if user has already used a referral code
  SELECT EXISTS(
    SELECT 1 FROM referrals WHERE referred_id = v_user_id
  ) INTO v_has_used_code;

  -- Get user's own referral code
  SELECT referral_code, total_referrals
  INTO v_referral_code, v_total_referrals
  FROM user_referral_codes
  WHERE user_id = v_user_id;

  RETURN jsonb_build_object(
    'success', true,
    'has_used_referral_code', v_has_used_code,
    'referral_code', v_referral_code,
    'total_referrals', COALESCE(v_total_referrals, 0)
  );
END;
$$;

-- Grant execute permission to authenticated users
GRANT EXECUTE ON FUNCTION get_referral_status() TO authenticated;

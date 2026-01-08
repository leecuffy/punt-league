/*
  # Daily Token Rewards System

  ## Overview
  Implements automatic daily token grants with Saturday bonus.

  ## 1. New Tables

  ### `daily_token_claims`
  - `id` (uuid, primary key)
  - `user_id` (uuid, FK to auth.users) - User who claimed
  - `claim_date` (date) - Date of claim (date only, no time)
  - `tokens_awarded` (integer) - Tokens awarded (10 or 20)
  - `is_saturday_bonus` (boolean) - Whether Saturday bonus was included
  - `claimed_at` (timestamptz) - Timestamp of claim
  - UNIQUE(user_id, claim_date) - One claim per user per day

  ## 2. Security
  - Enable RLS on daily_token_claims
  - Users can only view their own claims
  - Users can insert their own claims (via function)

  ## 3. Token Rewards
  - Daily reward: 10 tokens
  - Saturday bonus: +10 tokens (20 total on Saturdays)
  - Users must claim once per day
  - Cannot claim multiple times per day

  ## 4. Important Notes
  - Claims are date-based (not 24-hour rolling)
  - Saturday detection uses day of week (0=Sunday, 6=Saturday)
  - Automatic wallet creation if user doesn't have one
*/

-- ========================================
-- STEP 1: CREATE TABLE
-- ========================================

CREATE TABLE IF NOT EXISTS daily_token_claims (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  claim_date date DEFAULT CURRENT_DATE NOT NULL,
  tokens_awarded integer NOT NULL,
  is_saturday_bonus boolean DEFAULT false,
  claimed_at timestamptz DEFAULT now(),
  UNIQUE(user_id, claim_date)
);

CREATE INDEX IF NOT EXISTS idx_daily_claims_user_date ON daily_token_claims(user_id, claim_date DESC);

-- ========================================
-- STEP 2: ENABLE ROW LEVEL SECURITY
-- ========================================

ALTER TABLE daily_token_claims ENABLE ROW LEVEL SECURITY;

-- ========================================
-- STEP 3: CREATE RLS POLICIES
-- ========================================

CREATE POLICY "Users can view own claims"
  ON daily_token_claims FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own claims"
  ON daily_token_claims FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- ========================================
-- STEP 4: CREATE CLAIM FUNCTION
-- ========================================

CREATE OR REPLACE FUNCTION claim_daily_tokens()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  claiming_user_id uuid;
  today_date date;
  is_saturday boolean;
  tokens_to_award integer;
  already_claimed boolean;
  result jsonb;
BEGIN
  -- Get current user
  claiming_user_id := auth.uid();
  
  IF claiming_user_id IS NULL THEN
    RETURN jsonb_build_object(
      'success', false,
      'message', 'Not authenticated'
    );
  END IF;

  -- Get today's date
  today_date := CURRENT_DATE;
  
  -- Check if it's Saturday (6 = Saturday, where 0 = Sunday)
  is_saturday := EXTRACT(DOW FROM today_date) = 6;
  
  -- Determine token amount (10 daily + 10 Saturday bonus)
  tokens_to_award := CASE WHEN is_saturday THEN 20 ELSE 10 END;
  
  -- Check if already claimed today
  SELECT EXISTS(
    SELECT 1 FROM daily_token_claims 
    WHERE user_id = claiming_user_id 
    AND claim_date = today_date
  ) INTO already_claimed;
  
  IF already_claimed THEN
    RETURN jsonb_build_object(
      'success', false,
      'message', 'Daily tokens already claimed today'
    );
  END IF;
  
  -- Ensure user has a wallet (create if not exists)
  INSERT INTO user_wallets (user_id, token_balance, total_earned, total_spent)
  VALUES (claiming_user_id, 0, 0, 0)
  ON CONFLICT (user_id) DO NOTHING;
  
  -- Award tokens
  UPDATE user_wallets
  SET 
    token_balance = token_balance + tokens_to_award,
    total_earned = total_earned + tokens_to_award,
    updated_at = now()
  WHERE user_id = claiming_user_id;
  
  -- Record transaction
  INSERT INTO token_transactions (user_id, transaction_type, amount, description, metadata)
  VALUES (
    claiming_user_id,
    'reward',
    tokens_to_award,
    CASE WHEN is_saturday THEN 'Daily tokens (10) + Saturday bonus (10)' ELSE 'Daily tokens' END,
    jsonb_build_object(
      'claim_type', 'daily_reward',
      'is_saturday', is_saturday
    )
  );
  
  -- Record claim
  INSERT INTO daily_token_claims (user_id, claim_date, tokens_awarded, is_saturday_bonus)
  VALUES (claiming_user_id, today_date, tokens_to_award, is_saturday);
  
  -- Build success response
  result := jsonb_build_object(
    'success', true,
    'tokens_awarded', tokens_to_award,
    'is_saturday_bonus', is_saturday,
    'message', CASE 
      WHEN is_saturday THEN 'Claimed 20 tokens (10 daily + 10 Saturday bonus)!'
      ELSE 'Claimed 10 daily tokens!'
    END
  );
  
  RETURN result;
END;
$$;

-- ========================================
-- STEP 5: CREATE HELPER FUNCTION TO CHECK CLAIM STATUS
-- ========================================

CREATE OR REPLACE FUNCTION check_daily_claim_status()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  claiming_user_id uuid;
  today_date date;
  is_saturday boolean;
  has_claimed boolean;
  tokens_available integer;
  result jsonb;
BEGIN
  claiming_user_id := auth.uid();
  
  IF claiming_user_id IS NULL THEN
    RETURN jsonb_build_object(
      'can_claim', false,
      'message', 'Not authenticated'
    );
  END IF;

  today_date := CURRENT_DATE;
  is_saturday := EXTRACT(DOW FROM today_date) = 6;
  tokens_available := CASE WHEN is_saturday THEN 20 ELSE 10 END;
  
  SELECT EXISTS(
    SELECT 1 FROM daily_token_claims 
    WHERE user_id = claiming_user_id 
    AND claim_date = today_date
  ) INTO has_claimed;
  
  result := jsonb_build_object(
    'can_claim', NOT has_claimed,
    'has_claimed_today', has_claimed,
    'is_saturday', is_saturday,
    'tokens_available', tokens_available,
    'message', CASE 
      WHEN has_claimed THEN 'Already claimed today'
      WHEN is_saturday THEN 'Claim 20 tokens (10 daily + 10 Saturday bonus)!'
      ELSE 'Claim 10 daily tokens!'
    END
  );
  
  RETURN result;
END;
$$;
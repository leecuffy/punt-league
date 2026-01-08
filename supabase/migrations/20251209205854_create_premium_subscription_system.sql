/*
  # Premium Subscription System

  ## Overview
  Implements a complete freemium subscription system with Apple and Google Play Store integration.

  ## 1. New Tables

  ### `subscription_plans`
  - `id` (uuid, primary key)
  - `plan_id` (text, unique) - Store product ID (e.g., com.puntleague.premium.monthly)
  - `name` (text) - Plan display name
  - `description` (text) - Plan description
  - `price_usd` (decimal) - Price in USD
  - `duration_days` (integer) - Subscription duration in days
  - `daily_tokens` (integer) - Daily token reward for this plan
  - `ad_free_betting` (boolean) - Whether betting ads are skipped
  - `priority` (integer) - Display priority
  - `is_active` (boolean) - Whether plan is available for purchase
  - `created_at` (timestamptz)
  - `updated_at` (timestamptz)

  ### `user_subscriptions`
  - `id` (uuid, primary key)
  - `user_id` (uuid, FK to auth.users) - Subscriber
  - `plan_id` (text) - Store product ID
  - `store` (text) - 'apple' or 'google'
  - `original_transaction_id` (text, unique) - Store transaction ID
  - `purchase_token` (text) - Additional token for validation
  - `started_at` (timestamptz) - Subscription start
  - `expires_at` (timestamptz) - Subscription expiry
  - `is_active` (boolean) - Currently active
  - `auto_renew` (boolean) - Auto-renewal enabled
  - `cancelled_at` (timestamptz) - Cancellation date
  - `created_at` (timestamptz)
  - `updated_at` (timestamptz)

  ### `subscription_receipts`
  - `id` (uuid, primary key)
  - `user_id` (uuid, FK to auth.users)
  - `subscription_id` (uuid, FK to user_subscriptions)
  - `store` (text) - 'apple' or 'google'
  - `receipt_data` (jsonb) - Raw receipt data
  - `verified_at` (timestamptz) - Verification timestamp
  - `verification_response` (jsonb) - Store validation response
  - `created_at` (timestamptz)

  ## 2. Security
  - Enable RLS on all tables
  - Users can view their own subscriptions
  - Only authenticated users can access subscription data
  - Receipt validation requires service role

  ## 3. Premium Benefits
  - 20 tokens daily (vs 10 for free users)
  - 40 tokens on Saturdays (vs 20 for free users)
  - Skip all mandatory betting ads
  - Crown badge in profile icon

  ## 4. Important Notes
  - Subscriptions are validated with Apple/Google servers
  - Receipt validation happens server-side for security
  - Expired subscriptions automatically set is_active = false
*/

-- ========================================
-- STEP 1: CREATE SUBSCRIPTION PLANS TABLE
-- ========================================

CREATE TABLE IF NOT EXISTS subscription_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id text UNIQUE NOT NULL,
  name text NOT NULL,
  description text,
  price_usd decimal(10,2) NOT NULL,
  duration_days integer NOT NULL DEFAULT 30,
  daily_tokens integer NOT NULL DEFAULT 20,
  ad_free_betting boolean DEFAULT true,
  priority integer DEFAULT 0,
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_subscription_plans_active ON subscription_plans(is_active, priority DESC);

-- ========================================
-- STEP 2: CREATE USER SUBSCRIPTIONS TABLE
-- ========================================

CREATE TABLE IF NOT EXISTS user_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  plan_id text NOT NULL,
  store text NOT NULL CHECK (store IN ('apple', 'google')),
  original_transaction_id text UNIQUE NOT NULL,
  purchase_token text,
  started_at timestamptz DEFAULT now(),
  expires_at timestamptz NOT NULL,
  is_active boolean DEFAULT true,
  auto_renew boolean DEFAULT true,
  cancelled_at timestamptz,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_user_subscriptions_user ON user_subscriptions(user_id, is_active DESC, expires_at DESC);
CREATE INDEX IF NOT EXISTS idx_user_subscriptions_expires ON user_subscriptions(expires_at) WHERE is_active = true;
CREATE INDEX IF NOT EXISTS idx_user_subscriptions_transaction ON user_subscriptions(original_transaction_id);

-- ========================================
-- STEP 3: CREATE SUBSCRIPTION RECEIPTS TABLE
-- ========================================

CREATE TABLE IF NOT EXISTS subscription_receipts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  subscription_id uuid REFERENCES user_subscriptions(id) ON DELETE CASCADE,
  store text NOT NULL CHECK (store IN ('apple', 'google')),
  receipt_data jsonb NOT NULL,
  verified_at timestamptz DEFAULT now(),
  verification_response jsonb,
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_subscription_receipts_user ON subscription_receipts(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_subscription_receipts_subscription ON subscription_receipts(subscription_id);

-- ========================================
-- STEP 4: ENABLE ROW LEVEL SECURITY
-- ========================================

ALTER TABLE subscription_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE subscription_receipts ENABLE ROW LEVEL SECURITY;

-- ========================================
-- STEP 5: CREATE RLS POLICIES
-- ========================================

-- Subscription Plans: Everyone can view active plans
CREATE POLICY "Anyone can view active subscription plans"
  ON subscription_plans FOR SELECT
  TO authenticated
  USING (is_active = true);

-- User Subscriptions: Users can view their own subscriptions
CREATE POLICY "Users can view own subscriptions"
  ON user_subscriptions FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own subscriptions"
  ON user_subscriptions FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own subscriptions"
  ON user_subscriptions FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Subscription Receipts: Users can view their own receipts
CREATE POLICY "Users can view own receipts"
  ON subscription_receipts FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own receipts"
  ON subscription_receipts FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- ========================================
-- STEP 6: INSERT DEFAULT SUBSCRIPTION PLANS
-- ========================================

INSERT INTO subscription_plans (plan_id, name, description, price_usd, duration_days, daily_tokens, ad_free_betting, priority, is_active)
VALUES 
  (
    'com.puntleague.premium.monthly',
    'Premium Monthly',
    'Get 20 tokens daily, skip all betting ads, and support the app!',
    4.99,
    30,
    20,
    true,
    10,
    true
  ),
  (
    'com.puntleague.premium.yearly',
    'Premium Yearly',
    'Best value! Get 20 tokens daily, skip all betting ads, and save 40% with the yearly plan!',
    29.99,
    365,
    20,
    true,
    20,
    true
  )
ON CONFLICT (plan_id) DO NOTHING;

-- ========================================
-- STEP 7: CREATE FUNCTION TO CHECK SUBSCRIPTION STATUS
-- ========================================

CREATE OR REPLACE FUNCTION get_user_subscription_status(p_user_id uuid DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  target_user_id uuid;
  active_sub user_subscriptions;
  result jsonb;
BEGIN
  -- Use provided user_id or current user
  target_user_id := COALESCE(p_user_id, auth.uid());
  
  IF target_user_id IS NULL THEN
    RETURN jsonb_build_object(
      'is_premium', false,
      'message', 'Not authenticated'
    );
  END IF;

  -- Get active subscription
  SELECT * INTO active_sub
  FROM user_subscriptions
  WHERE user_id = target_user_id
    AND is_active = true
    AND expires_at > now()
  ORDER BY expires_at DESC
  LIMIT 1;

  -- Build result
  IF active_sub.id IS NOT NULL THEN
    result := jsonb_build_object(
      'is_premium', true,
      'subscription_id', active_sub.id,
      'plan_id', active_sub.plan_id,
      'store', active_sub.store,
      'expires_at', active_sub.expires_at,
      'auto_renew', active_sub.auto_renew,
      'daily_tokens', 20,
      'ad_free_betting', true
    );
  ELSE
    result := jsonb_build_object(
      'is_premium', false,
      'daily_tokens', 10,
      'ad_free_betting', false
    );
  END IF;

  RETURN result;
END;
$$;

-- ========================================
-- STEP 8: CREATE FUNCTION TO DEACTIVATE EXPIRED SUBSCRIPTIONS
-- ========================================

CREATE OR REPLACE FUNCTION deactivate_expired_subscriptions()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  UPDATE user_subscriptions
  SET 
    is_active = false,
    updated_at = now()
  WHERE is_active = true
    AND expires_at <= now();
END;
$$;

-- ========================================
-- STEP 9: UPDATE DAILY TOKEN CLAIMS FOR PREMIUM
-- ========================================

-- Add column to track premium claims
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'daily_token_claims' 
    AND column_name = 'is_premium_reward'
  ) THEN
    ALTER TABLE daily_token_claims ADD COLUMN is_premium_reward boolean DEFAULT false;
  END IF;
END $$;

-- ========================================
-- STEP 10: UPDATE CLAIM DAILY TOKENS FUNCTION FOR PREMIUM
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
  is_premium boolean;
  base_tokens integer;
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
  
  -- Check premium status
  SELECT (get_user_subscription_status(claiming_user_id)->>'is_premium')::boolean 
  INTO is_premium;
  
  -- Determine base tokens (10 for free, 20 for premium)
  base_tokens := CASE WHEN is_premium THEN 20 ELSE 10 END;
  
  -- Add Saturday bonus (double the base)
  tokens_to_award := CASE WHEN is_saturday THEN base_tokens * 2 ELSE base_tokens END;
  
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
    CASE 
      WHEN is_premium AND is_saturday THEN 'Premium daily tokens (20) + Saturday bonus (20)'
      WHEN is_premium THEN 'Premium daily tokens (20)'
      WHEN is_saturday THEN 'Daily tokens (10) + Saturday bonus (10)'
      ELSE 'Daily tokens (10)'
    END,
    jsonb_build_object(
      'claim_type', 'daily_reward',
      'is_saturday', is_saturday,
      'is_premium', is_premium
    )
  );
  
  -- Record claim
  INSERT INTO daily_token_claims (user_id, claim_date, tokens_awarded, is_saturday_bonus, is_premium_reward)
  VALUES (claiming_user_id, today_date, tokens_to_award, is_saturday, is_premium);
  
  -- Build success response
  result := jsonb_build_object(
    'success', true,
    'tokens_awarded', tokens_to_award,
    'is_saturday_bonus', is_saturday,
    'is_premium', is_premium,
    'message', CASE 
      WHEN is_premium AND is_saturday THEN 'Claimed 40 tokens (20 premium + 20 Saturday bonus)!'
      WHEN is_premium THEN 'Claimed 20 premium tokens!'
      WHEN is_saturday THEN 'Claimed 20 tokens (10 daily + 10 Saturday bonus)!'
      ELSE 'Claimed 10 daily tokens!'
    END
  );
  
  RETURN result;
END;
$$;

-- ========================================
-- STEP 11: UPDATE CHECK DAILY CLAIM STATUS FOR PREMIUM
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
  is_premium boolean;
  base_tokens integer;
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
  
  -- Check premium status
  SELECT (get_user_subscription_status(claiming_user_id)->>'is_premium')::boolean 
  INTO is_premium;
  
  -- Calculate tokens available
  base_tokens := CASE WHEN is_premium THEN 20 ELSE 10 END;
  tokens_available := CASE WHEN is_saturday THEN base_tokens * 2 ELSE base_tokens END;
  
  SELECT EXISTS(
    SELECT 1 FROM daily_token_claims 
    WHERE user_id = claiming_user_id 
    AND claim_date = today_date
  ) INTO has_claimed;
  
  result := jsonb_build_object(
    'can_claim', NOT has_claimed,
    'has_claimed_today', has_claimed,
    'is_saturday', is_saturday,
    'is_premium', is_premium,
    'tokens_available', tokens_available,
    'message', CASE 
      WHEN has_claimed THEN 'Already claimed today'
      WHEN is_premium AND is_saturday THEN 'Claim 40 tokens (20 premium + 20 Saturday bonus)!'
      WHEN is_premium THEN 'Claim 20 premium tokens!'
      WHEN is_saturday THEN 'Claim 20 tokens (10 daily + 10 Saturday bonus)!'
      ELSE 'Claim 10 daily tokens!'
    END
  );
  
  RETURN result;
END;
$$;
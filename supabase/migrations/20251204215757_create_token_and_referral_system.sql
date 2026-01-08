/*
  # Token and Referral System

  ## Overview
  Complete token economy system with wallet, referral rewards, and ad-based earning.

  ## 1. New Tables

  ### `user_wallets`
  - `user_id` (uuid, FK to auth.users) - User identifier
  - `token_balance` (integer) - Current token balance
  - `total_earned` (integer) - Lifetime tokens earned
  - `total_spent` (integer) - Lifetime tokens spent
  - `created_at` (timestamptz)
  - `updated_at` (timestamptz)
  - PRIMARY KEY (user_id)

  ### `token_transactions`
  - `id` (uuid, primary key)
  - `user_id` (uuid, FK to auth.users) - User receiving/spending tokens
  - `transaction_type` (text) - "referral_bonus", "ad_watch", "bet_placed", "bet_won", "purchase"
  - `amount` (integer) - Token amount (positive for earning, negative for spending)
  - `description` (text) - Transaction description
  - `metadata` (jsonb) - Additional data (referral_id, ad_id, bet_id, etc.)
  - `created_at` (timestamptz)

  ### `referrals`
  - `id` (uuid, primary key)
  - `referrer_id` (uuid, FK to auth.users) - User who sent invite
  - `referred_id` (uuid, FK to auth.users) - User who accepted invite
  - `referral_code` (text, unique) - Unique referral code
  - `reward_claimed` (boolean) - Whether referrer received reward
  - `created_at` (timestamptz)

  ### `user_referral_codes`
  - `user_id` (uuid, FK to auth.users) - User identifier
  - `referral_code` (text, unique) - User's personal referral code
  - `total_referrals` (integer) - Number of successful referrals
  - `created_at` (timestamptz)
  - PRIMARY KEY (user_id)

  ### `ad_watches`
  - `id` (uuid, primary key)
  - `user_id` (uuid, FK to auth.users) - User who watched ad
  - `ad_type` (text) - Type of ad watched
  - `tokens_earned` (integer) - Tokens earned from this ad
  - `watched_at` (timestamptz)

  ## 2. Security
  - Enable RLS on all tables
  - Users can only view/update their own wallet
  - Referral codes must be unique and validated
  - Token transactions are append-only (no updates/deletes)
  - Ad watches tracked to prevent abuse

  ## 3. Important Notes
  - Referral reward: 10 tokens per successful referral
  - Ad watch reward: 5 tokens per ad (configurable)
  - Initial wallet created with 0 tokens on user signup
  - All token transactions logged for audit trail
*/

-- ========================================
-- STEP 1: CREATE ALL TABLES
-- ========================================

-- Create user_wallets table
CREATE TABLE IF NOT EXISTS user_wallets (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  token_balance integer DEFAULT 0 NOT NULL CHECK (token_balance >= 0),
  total_earned integer DEFAULT 0 NOT NULL,
  total_spent integer DEFAULT 0 NOT NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create token_transactions table
CREATE TABLE IF NOT EXISTS token_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  transaction_type text NOT NULL CHECK (transaction_type IN ('referral_bonus', 'ad_watch', 'bet_placed', 'bet_won', 'purchase', 'reward', 'admin_credit')),
  amount integer NOT NULL,
  description text,
  metadata jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz DEFAULT now()
);

-- Create user_referral_codes table
CREATE TABLE IF NOT EXISTS user_referral_codes (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  referral_code text UNIQUE NOT NULL,
  total_referrals integer DEFAULT 0 NOT NULL,
  created_at timestamptz DEFAULT now()
);

-- Create referrals table
CREATE TABLE IF NOT EXISTS referrals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  referrer_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  referred_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  referral_code text NOT NULL,
  reward_claimed boolean DEFAULT false,
  created_at timestamptz DEFAULT now(),
  UNIQUE(referred_id)
);

-- Create ad_watches table
CREATE TABLE IF NOT EXISTS ad_watches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  ad_type text DEFAULT 'standard',
  tokens_earned integer DEFAULT 5 NOT NULL,
  watched_at timestamptz DEFAULT now()
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_token_transactions_user_id ON token_transactions(user_id);
CREATE INDEX IF NOT EXISTS idx_token_transactions_created_at ON token_transactions(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_referrals_referrer_id ON referrals(referrer_id);
CREATE INDEX IF NOT EXISTS idx_referrals_referral_code ON referrals(referral_code);
CREATE INDEX IF NOT EXISTS idx_ad_watches_user_id ON ad_watches(user_id);

-- ========================================
-- STEP 2: ENABLE ROW LEVEL SECURITY
-- ========================================

ALTER TABLE user_wallets ENABLE ROW LEVEL SECURITY;
ALTER TABLE token_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_referral_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE referrals ENABLE ROW LEVEL SECURITY;
ALTER TABLE ad_watches ENABLE ROW LEVEL SECURITY;

-- ========================================
-- STEP 3: CREATE RLS POLICIES
-- ========================================

-- user_wallets policies
CREATE POLICY "Users can view own wallet"
  ON user_wallets FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can update own wallet"
  ON user_wallets FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can insert own wallet"
  ON user_wallets FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- token_transactions policies
CREATE POLICY "Users can view own transactions"
  ON token_transactions FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own transactions"
  ON token_transactions FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- user_referral_codes policies
CREATE POLICY "Users can view own referral code"
  ON user_referral_codes FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can view all referral codes"
  ON user_referral_codes FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Users can insert own referral code"
  ON user_referral_codes FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own referral code"
  ON user_referral_codes FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- referrals policies
CREATE POLICY "Users can view referrals they made"
  ON referrals FOR SELECT
  TO authenticated
  USING (auth.uid() = referrer_id OR auth.uid() = referred_id);

CREATE POLICY "Users can insert referrals"
  ON referrals FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = referred_id);

-- ad_watches policies
CREATE POLICY "Users can view own ad watches"
  ON ad_watches FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own ad watches"
  ON ad_watches FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- ========================================
-- STEP 4: CREATE HELPER FUNCTIONS
-- ========================================

-- Function to generate unique referral code
CREATE OR REPLACE FUNCTION generate_referral_code(user_id_param uuid)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  new_code text;
  code_exists boolean;
BEGIN
  LOOP
    new_code := upper(substring(md5(random()::text || user_id_param::text) from 1 for 8));
    
    SELECT EXISTS(SELECT 1 FROM user_referral_codes WHERE referral_code = new_code) INTO code_exists;
    
    EXIT WHEN NOT code_exists;
  END LOOP;
  
  RETURN new_code;
END;
$$;

-- Function to create wallet on user signup
CREATE OR REPLACE FUNCTION create_user_wallet()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  INSERT INTO user_wallets (user_id, token_balance, total_earned, total_spent)
  VALUES (NEW.id, 0, 0, 0)
  ON CONFLICT (user_id) DO NOTHING;
  
  INSERT INTO user_referral_codes (user_id, referral_code)
  VALUES (NEW.id, generate_referral_code(NEW.id))
  ON CONFLICT (user_id) DO NOTHING;
  
  RETURN NEW;
END;
$$;

-- Create trigger for automatic wallet creation
DROP TRIGGER IF EXISTS create_wallet_on_signup ON auth.users;
CREATE TRIGGER create_wallet_on_signup
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION create_user_wallet();

-- Function to add tokens
CREATE OR REPLACE FUNCTION add_tokens(
  user_id_param uuid,
  amount_param integer,
  transaction_type_param text,
  description_param text DEFAULT NULL,
  metadata_param jsonb DEFAULT '{}'::jsonb
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  UPDATE user_wallets
  SET 
    token_balance = token_balance + amount_param,
    total_earned = total_earned + amount_param,
    updated_at = now()
  WHERE user_id = user_id_param;
  
  INSERT INTO token_transactions (user_id, transaction_type, amount, description, metadata)
  VALUES (user_id_param, transaction_type_param, amount_param, description_param, metadata_param);
END;
$$;

-- Function to spend tokens
CREATE OR REPLACE FUNCTION spend_tokens(
  user_id_param uuid,
  amount_param integer,
  transaction_type_param text,
  description_param text DEFAULT NULL,
  metadata_param jsonb DEFAULT '{}'::jsonb
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  current_balance integer;
BEGIN
  SELECT token_balance INTO current_balance
  FROM user_wallets
  WHERE user_id = user_id_param;
  
  IF current_balance < amount_param THEN
    RETURN false;
  END IF;
  
  UPDATE user_wallets
  SET 
    token_balance = token_balance - amount_param,
    total_spent = total_spent + amount_param,
    updated_at = now()
  WHERE user_id = user_id_param;
  
  INSERT INTO token_transactions (user_id, transaction_type, amount, description, metadata)
  VALUES (user_id_param, transaction_type_param, -amount_param, description_param, metadata_param);
  
  RETURN true;
END;
$$;

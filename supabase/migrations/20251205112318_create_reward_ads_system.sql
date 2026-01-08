/*
  # Create Reward-Based Ads Viewing System

  1. New Tables
    - `reward_ads` - Ads that users can watch to earn tokens
    - `reward_ad_views` - Track when users view reward ads
    - `reward_ad_clicks` - Track when users click on reward ads

  2. Security
    - Enable RLS on all tables
    - Users can view active ads
    - Users can only create/view their own views and clicks

  3. Functions
    - Function to check daily view limit
    - Function to award tokens for completed ad views
*/

-- Create reward_ads table
CREATE TABLE IF NOT EXISTS reward_ads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text,
  image_url text,
  click_url text,
  ad_type text NOT NULL DEFAULT 'image',
  duration_seconds integer DEFAULT 0,
  token_reward integer DEFAULT 10,
  is_active boolean DEFAULT true,
  daily_view_limit integer DEFAULT 10,
  priority integer DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create reward_ad_views table
CREATE TABLE IF NOT EXISTS reward_ad_views (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  ad_id uuid NOT NULL REFERENCES reward_ads(id) ON DELETE CASCADE,
  viewed_at timestamptz DEFAULT now(),
  view_duration_seconds integer DEFAULT 0,
  completed boolean DEFAULT false,
  tokens_earned integer DEFAULT 0,
  device_info jsonb DEFAULT '{}'::jsonb
);

-- Create reward_ad_clicks table
CREATE TABLE IF NOT EXISTS reward_ad_clicks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  ad_id uuid NOT NULL REFERENCES reward_ads(id) ON DELETE CASCADE,
  view_id uuid REFERENCES reward_ad_views(id) ON DELETE SET NULL,
  clicked_at timestamptz DEFAULT now()
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_reward_ads_active_priority 
  ON reward_ads(is_active, priority DESC);

CREATE INDEX IF NOT EXISTS idx_reward_ad_views_user_date 
  ON reward_ad_views(user_id, viewed_at DESC);

CREATE INDEX IF NOT EXISTS idx_reward_ad_views_ad 
  ON reward_ad_views(ad_id, viewed_at DESC);

CREATE INDEX IF NOT EXISTS idx_reward_ad_clicks_user 
  ON reward_ad_clicks(user_id, clicked_at DESC);

-- Enable RLS
ALTER TABLE reward_ads ENABLE ROW LEVEL SECURITY;
ALTER TABLE reward_ad_views ENABLE ROW LEVEL SECURITY;
ALTER TABLE reward_ad_clicks ENABLE ROW LEVEL SECURITY;

-- RLS Policies for reward_ads table
CREATE POLICY "Anyone can view active reward ads"
  ON reward_ads FOR SELECT
  USING (is_active = true);

CREATE POLICY "Authenticated users can view all reward ads"
  ON reward_ads FOR SELECT
  TO authenticated
  USING (true);

-- RLS Policies for reward_ad_views table
CREATE POLICY "Users can view own reward ad views"
  ON reward_ad_views FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create own reward ad views"
  ON reward_ad_views FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own reward ad views"
  ON reward_ad_views FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id);

-- RLS Policies for reward_ad_clicks table
CREATE POLICY "Users can view own reward ad clicks"
  ON reward_ad_clicks FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create own reward ad clicks"
  ON reward_ad_clicks FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- Function to check if user can view reward ad
CREATE OR REPLACE FUNCTION can_view_reward_ad(p_user_id uuid, p_ad_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_daily_limit integer;
  v_views_today integer;
BEGIN
  SELECT daily_view_limit INTO v_daily_limit
  FROM reward_ads
  WHERE id = p_ad_id AND is_active = true;

  IF v_daily_limit IS NULL THEN
    RETURN false;
  END IF;

  SELECT COUNT(*) INTO v_views_today
  FROM reward_ad_views
  WHERE user_id = p_user_id
    AND ad_id = p_ad_id
    AND viewed_at >= CURRENT_DATE
    AND completed = true;

  RETURN v_views_today < v_daily_limit;
END;
$$;

-- Function to complete reward ad view and award tokens
CREATE OR REPLACE FUNCTION complete_reward_ad_view(
  p_view_id uuid,
  p_view_duration_seconds integer
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_user_id uuid;
  v_ad_id uuid;
  v_required_duration integer;
  v_token_reward integer;
  v_already_completed boolean;
BEGIN
  SELECT user_id, ad_id, completed INTO v_user_id, v_ad_id, v_already_completed
  FROM reward_ad_views
  WHERE id = p_view_id;

  IF v_user_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'View not found');
  END IF;

  IF v_already_completed THEN
    RETURN jsonb_build_object('success', false, 'error', 'Ad view already completed');
  END IF;

  SELECT duration_seconds, token_reward INTO v_required_duration, v_token_reward
  FROM reward_ads
  WHERE id = v_ad_id AND is_active = true;

  IF v_required_duration IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Ad not found or inactive');
  END IF;

  IF p_view_duration_seconds < v_required_duration THEN
    UPDATE reward_ad_views
    SET view_duration_seconds = p_view_duration_seconds,
        completed = false,
        tokens_earned = 0
    WHERE id = p_view_id;

    RETURN jsonb_build_object(
      'success', false, 
      'error', 'View duration too short',
      'required', v_required_duration,
      'actual', p_view_duration_seconds
    );
  END IF;

  UPDATE reward_ad_views
  SET view_duration_seconds = p_view_duration_seconds,
      completed = true,
      tokens_earned = v_token_reward
  WHERE id = p_view_id;

  INSERT INTO token_transactions (
    user_id,
    transaction_type,
    amount,
    description,
    metadata
  ) VALUES (
    v_user_id,
    'ad_watch',
    v_token_reward,
    'Tokens earned from watching ad',
    jsonb_build_object('ad_id', v_ad_id, 'view_id', p_view_id)
  );

  INSERT INTO user_wallets (user_id, token_balance, total_earned)
  VALUES (v_user_id, v_token_reward, v_token_reward)
  ON CONFLICT (user_id) 
  DO UPDATE SET 
    token_balance = user_wallets.token_balance + v_token_reward,
    total_earned = user_wallets.total_earned + v_token_reward,
    updated_at = now();

  RETURN jsonb_build_object(
    'success', true,
    'tokens_earned', v_token_reward
  );
END;
$$;

-- Insert sample reward ads
INSERT INTO reward_ads (title, description, image_url, click_url, ad_type, duration_seconds, token_reward, priority)
VALUES 
  (
    'Earn 50 Tokens!',
    'Watch this 30-second video to earn 50 tokens instantly',
    'https://images.pexels.com/photos/3756767/pexels-photo-3756767.jpeg',
    'https://example.com/partner1',
    'video',
    30,
    50,
    10
  ),
  (
    'Daily Bonus: 25 Tokens',
    'Quick interactive ad - earn 25 tokens in 15 seconds',
    'https://images.pexels.com/photos/6693661/pexels-photo-6693661.jpeg',
    'https://example.com/partner2',
    'interactive',
    15,
    25,
    5
  ),
  (
    'Special Offer - 10 Tokens',
    'View this special offer and earn 10 tokens',
    'https://images.pexels.com/photos/5632402/pexels-photo-5632402.jpeg',
    'https://example.com/partner3',
    'image',
    5,
    10,
    1
  );

/*
  # Create Mandatory Bet Ads System

  1. New Tables
    - `mandatory_ad_views` - Track mandatory ad views before placing bets
    
  2. Changes
    - Add new ad category 'mandatory_bet' to reward_ads
    - Create function to check if user has watched required ads today
    - Create function to record mandatory ad view
    
  3. Security
    - Enable RLS on mandatory_ad_views
    - Users can only see and create their own views
*/

-- Create mandatory_ad_views table to track required ad views
CREATE TABLE IF NOT EXISTS mandatory_ad_views (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  ad_id uuid REFERENCES reward_ads(id) ON DELETE SET NULL,
  viewed_at timestamptz DEFAULT now(),
  view_date date DEFAULT CURRENT_DATE,
  completed boolean DEFAULT true
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_mandatory_ad_views_user_date 
  ON mandatory_ad_views(user_id, view_date);

-- Enable RLS
ALTER TABLE mandatory_ad_views ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Users can view own mandatory ad views"
  ON mandatory_ad_views FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create own mandatory ad views"
  ON mandatory_ad_views FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- Function to get mandatory ad count for today
CREATE OR REPLACE FUNCTION get_mandatory_ads_watched_today(p_user_id uuid)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_count integer;
BEGIN
  SELECT COUNT(*) INTO v_count
  FROM mandatory_ad_views
  WHERE user_id = p_user_id
    AND view_date = CURRENT_DATE
    AND completed = true;
  
  RETURN COALESCE(v_count, 0);
END;
$$;

-- Function to check if user can place bet (has watched 2 ads today)
CREATE OR REPLACE FUNCTION can_place_bet_today(p_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_ads_watched integer;
  v_required_ads integer := 2;
BEGIN
  SELECT get_mandatory_ads_watched_today(p_user_id) INTO v_ads_watched;
  
  RETURN jsonb_build_object(
    'can_bet', v_ads_watched >= v_required_ads,
    'ads_watched', v_ads_watched,
    'ads_required', v_required_ads,
    'ads_remaining', GREATEST(0, v_required_ads - v_ads_watched)
  );
END;
$$;

-- Function to record mandatory ad view
CREATE OR REPLACE FUNCTION record_mandatory_ad_view(
  p_user_id uuid,
  p_ad_id uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_ads_watched integer;
  v_required_ads integer := 2;
BEGIN
  -- Insert the mandatory ad view
  INSERT INTO mandatory_ad_views (user_id, ad_id, completed)
  VALUES (p_user_id, p_ad_id, true);
  
  -- Get updated count
  SELECT get_mandatory_ads_watched_today(p_user_id) INTO v_ads_watched;
  
  RETURN jsonb_build_object(
    'success', true,
    'ads_watched', v_ads_watched,
    'ads_required', v_required_ads,
    'can_bet', v_ads_watched >= v_required_ads
  );
END;
$$;

-- Add mandatory_bet category ads
INSERT INTO reward_ads (title, description, image_url, click_url, ad_type, duration_seconds, token_reward, priority, daily_view_limit)
VALUES 
  (
    'Daily Betting Ad 1',
    'Watch this quick ad to unlock betting for today',
    'https://images.pexels.com/photos/730547/pexels-photo-730547.jpeg',
    NULL,
    'mandatory_bet',
    5,
    0,
    100,
    2
  ),
  (
    'Daily Betting Ad 2',
    'One more quick ad to start placing bets',
    'https://images.pexels.com/photos/3769021/pexels-photo-3769021.jpeg',
    NULL,
    'mandatory_bet',
    5,
    0,
    99,
    2
  )
ON CONFLICT DO NOTHING;

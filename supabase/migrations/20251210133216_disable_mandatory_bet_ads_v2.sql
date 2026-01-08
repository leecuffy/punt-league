/*
  # Disable Mandatory Bet Ads Temporarily

  ## Overview
  Disables the mandatory bet ads system until an ad provider is connected.
  Adds a feature flag system for easy re-enabling after app store approval.

  ## Changes
  1. Create app_settings table for feature flags
  2. Add 'mandatory_bet_ads_enabled' flag (default: false)
  3. Update can_place_bet_today to check feature flag
  4. Update get_bet_ad_requirement to check feature flag

  ## To Re-enable After App Store Approval
  Run: UPDATE app_settings SET value = 'true' WHERE key = 'mandatory_bet_ads_enabled';
*/

-- Create app_settings table for feature flags
CREATE TABLE IF NOT EXISTS app_settings (
  key text PRIMARY KEY,
  value text NOT NULL,
  description text,
  updated_at timestamptz DEFAULT now()
);

-- Enable RLS
ALTER TABLE app_settings ENABLE ROW LEVEL SECURITY;

-- Allow authenticated users to read settings
CREATE POLICY "Anyone can read app settings"
  ON app_settings FOR SELECT
  TO authenticated
  USING (true);

-- Insert the feature flag (disabled by default)
INSERT INTO app_settings (key, value, description)
VALUES 
  ('mandatory_bet_ads_enabled', 'false', 'Enable/disable mandatory bet ads requirement')
ON CONFLICT (key) DO UPDATE
  SET value = 'false',
      updated_at = now();

-- Helper function to check if feature is enabled
CREATE OR REPLACE FUNCTION is_feature_enabled(feature_key text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  feature_value text;
BEGIN
  SELECT value INTO feature_value
  FROM app_settings
  WHERE key = feature_key;
  
  RETURN COALESCE(feature_value = 'true', false);
END;
$$;

-- Update can_place_bet_today to respect feature flag
CREATE OR REPLACE FUNCTION can_place_bet_today(p_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  today_date date;
  ads_watched_today integer;
  bets_placed_today integer;
  ads_required integer;
  is_premium boolean;
  can_bet boolean;
  ads_enabled boolean;
  result jsonb;
BEGIN
  -- Check if mandatory bet ads feature is enabled
  SELECT is_feature_enabled('mandatory_bet_ads_enabled') INTO ads_enabled;
  
  -- If ads are disabled, everyone can bet freely
  IF NOT ads_enabled THEN
    RETURN jsonb_build_object(
      'can_bet', true,
      'is_premium', false,
      'ads_watched', 0,
      'ads_required', 0,
      'bets_placed', 0,
      'ads_enabled', false,
      'message', 'Bet freely - ads not required'
    );
  END IF;
  
  -- Get today's date
  today_date := CURRENT_DATE;
  
  -- Check premium status
  SELECT (get_user_subscription_status(p_user_id)->>'is_premium')::boolean 
  INTO is_premium;
  
  -- Premium users can always bet (skip ads)
  IF is_premium THEN
    RETURN jsonb_build_object(
      'can_bet', true,
      'is_premium', true,
      'ads_watched', 0,
      'ads_required', 0,
      'bets_placed', 0,
      'ads_enabled', true,
      'message', 'Premium user - no ads required'
    );
  END IF;
  
  -- Count ads watched today (mandatory_bet type only)
  SELECT COUNT(*)::integer INTO ads_watched_today
  FROM reward_ad_views rav
  INNER JOIN reward_ads ra ON rav.ad_id = ra.id
  WHERE rav.user_id = p_user_id
    AND DATE(rav.viewed_at) = today_date
    AND ra.ad_type = 'mandatory_bet'
    AND rav.completed = true;
  
  -- Count bets placed today
  SELECT COUNT(*)::integer INTO bets_placed_today
  FROM bets
  WHERE user_id = p_user_id
    AND DATE(placed_at) = today_date;
  
  -- Calculate ads required: MIN(bets_placed + 1, 2)
  ads_required := LEAST(bets_placed_today + 1, 2);
  
  -- Can bet if ads watched >= ads required
  can_bet := ads_watched_today >= ads_required;
  
  result := jsonb_build_object(
    'can_bet', can_bet,
    'is_premium', false,
    'ads_watched', ads_watched_today,
    'ads_required', ads_required,
    'bets_placed', bets_placed_today,
    'ads_enabled', true,
    'message', CASE
      WHEN can_bet THEN 'Ready to place bet'
      WHEN bets_placed_today = 0 THEN 'Watch 1 ad to place your first bet today'
      ELSE format('Watch %s more ad to continue betting', ads_required - ads_watched_today)
    END
  );
  
  RETURN result;
END;
$$;

-- Update get_bet_ad_requirement to respect feature flag
CREATE OR REPLACE FUNCTION get_bet_ad_requirement(p_user_id uuid DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  target_user_id uuid;
  today_date date;
  ads_watched_today integer;
  bets_placed_today integer;
  ads_required integer;
  ads_needed integer;
  is_premium boolean;
  ads_enabled boolean;
  result jsonb;
BEGIN
  -- Use provided user_id or current user
  target_user_id := COALESCE(p_user_id, auth.uid());
  
  IF target_user_id IS NULL THEN
    RETURN jsonb_build_object(
      'error', 'Not authenticated'
    );
  END IF;

  -- Check if mandatory bet ads feature is enabled
  SELECT is_feature_enabled('mandatory_bet_ads_enabled') INTO ads_enabled;
  
  -- If ads are disabled, no ads needed
  IF NOT ads_enabled THEN
    RETURN jsonb_build_object(
      'is_premium', false,
      'ads_needed', 0,
      'ads_watched', 0,
      'ads_required', 0,
      'bets_placed', 0,
      'can_bet', true,
      'ads_enabled', false,
      'message', 'Bet freely - ads not required'
    );
  END IF;

  -- Get today's date
  today_date := CURRENT_DATE;
  
  -- Check premium status
  SELECT (get_user_subscription_status(target_user_id)->>'is_premium')::boolean 
  INTO is_premium;
  
  -- Premium users need 0 ads
  IF is_premium THEN
    RETURN jsonb_build_object(
      'is_premium', true,
      'ads_needed', 0,
      'ads_watched', 0,
      'ads_required', 0,
      'bets_placed', 0,
      'can_bet', true,
      'ads_enabled', true,
      'message', 'Premium - no ads required'
    );
  END IF;
  
  -- Count ads watched today (mandatory_bet type only)
  SELECT COALESCE(COUNT(*), 0)::integer INTO ads_watched_today
  FROM reward_ad_views rav
  INNER JOIN reward_ads ra ON rav.ad_id = ra.id
  WHERE rav.user_id = target_user_id
    AND DATE(rav.viewed_at) = today_date
    AND ra.ad_type = 'mandatory_bet'
    AND rav.completed = true;
  
  -- Count bets placed today
  SELECT COALESCE(COUNT(*), 0)::integer INTO bets_placed_today
  FROM bets
  WHERE user_id = target_user_id
    AND DATE(placed_at) = today_date;
  
  -- Calculate ads required for next bet
  ads_required := LEAST(bets_placed_today + 1, 2);
  
  -- Calculate how many more ads are needed
  ads_needed := GREATEST(ads_required - ads_watched_today, 0);
  
  result := jsonb_build_object(
    'is_premium', false,
    'ads_needed', ads_needed,
    'ads_watched', ads_watched_today,
    'ads_required', ads_required,
    'bets_placed', bets_placed_today,
    'can_bet', ads_needed = 0,
    'ads_enabled', true,
    'message', CASE
      WHEN ads_needed = 0 THEN 'Ready to bet'
      WHEN bets_placed_today = 0 THEN 'Watch 1 ad to place your first bet'
      ELSE format('Watch %s more ad to continue betting', ads_needed)
    END
  );
  
  RETURN result;
END;
$$;
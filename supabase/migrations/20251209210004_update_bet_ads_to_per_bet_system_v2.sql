/*
  # Update Bet Ads to Per-Bet System

  ## Overview
  Changes the mandatory bet ads from daily (2 ads per day) to per-bet system:
  - 1 ad required before first bet of the day
  - 2 ads total required if placing 2+ bets per day
  - Premium users skip all betting ads
  - Earn section ads remain separate and optional

  ## Changes

  1. Track bets placed today (not just ads watched)
  2. Update `can_place_bet_today` to check bets vs ads relationship
  3. Create `get_bet_ad_requirement` function for UI
  4. Premium users bypass all ad requirements

  ## Ad Logic
  - Free users: ads_needed = MIN(bets_today + 1, 2) - ads_watched
  - Premium users: ads_needed = 0 (always skip)
  - If ads_needed > 0, show ad gate
  - If ads_needed = 0, allow bet placement

  ## Important Notes
  - This is date-based (resets daily at midnight)
  - Premium status checked on every bet attempt
  - Earn section ads are separate and don't count toward betting ads
*/

-- ========================================
-- STEP 1: UPDATE CAN_PLACE_BET_TODAY FUNCTION
-- ========================================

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
  result jsonb;
BEGIN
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
      'message', 'Premium user - no ads required'
    );
  END IF;
  
  -- Count ads watched today (mandatory_bet type only)
  SELECT COUNT(*)::integer INTO ads_watched_today
  FROM user_ad_views
  WHERE user_id = p_user_id
    AND DATE(viewed_at) = today_date
    AND ad_type = 'mandatory_bet';
  
  -- Count bets placed today
  SELECT COUNT(*)::integer INTO bets_placed_today
  FROM bets
  WHERE user_id = p_user_id
    AND DATE(created_at) = today_date;
  
  -- Calculate ads required: MIN(bets_placed + 1, 2)
  -- First bet needs 1 ad, subsequent bets need 1 more ad (max 2 total)
  ads_required := LEAST(bets_placed_today + 1, 2);
  
  -- Can bet if ads watched >= ads required
  can_bet := ads_watched_today >= ads_required;
  
  result := jsonb_build_object(
    'can_bet', can_bet,
    'is_premium', false,
    'ads_watched', ads_watched_today,
    'ads_required', ads_required,
    'bets_placed', bets_placed_today,
    'message', CASE
      WHEN can_bet THEN 'Ready to place bet'
      WHEN bets_placed_today = 0 THEN 'Watch 1 ad to place your first bet today'
      ELSE format('Watch %s more ad to continue betting', ads_required - ads_watched_today)
    END
  );
  
  RETURN result;
END;
$$;

-- ========================================
-- STEP 2: CREATE GET_BET_AD_REQUIREMENT FUNCTION
-- ========================================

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
  result jsonb;
BEGIN
  -- Use provided user_id or current user
  target_user_id := COALESCE(p_user_id, auth.uid());
  
  IF target_user_id IS NULL THEN
    RETURN jsonb_build_object(
      'error', 'Not authenticated'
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
      'message', 'Premium - no ads required'
    );
  END IF;
  
  -- Count ads watched today (mandatory_bet type only)
  SELECT COALESCE(COUNT(*), 0)::integer INTO ads_watched_today
  FROM user_ad_views
  WHERE user_id = target_user_id
    AND DATE(viewed_at) = today_date
    AND ad_type = 'mandatory_bet';
  
  -- Count bets placed today
  SELECT COALESCE(COUNT(*), 0)::integer INTO bets_placed_today
  FROM bets
  WHERE user_id = target_user_id
    AND DATE(created_at) = today_date;
  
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
    'message', CASE
      WHEN ads_needed = 0 THEN 'Ready to bet'
      WHEN bets_placed_today = 0 THEN 'Watch 1 ad to place your first bet'
      ELSE format('Watch %s more ad to continue betting', ads_needed)
    END
  );
  
  RETURN result;
END;
$$;

-- ========================================
-- STEP 3: DROP AND RECREATE RECORD_MANDATORY_AD_VIEW
-- ========================================

DROP FUNCTION IF EXISTS record_mandatory_ad_view(uuid, uuid);

CREATE OR REPLACE FUNCTION record_mandatory_ad_view(
  p_user_id uuid,
  p_ad_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  today_date date;
  ads_watched_count integer;
  bets_placed_today integer;
  ads_required integer;
  can_bet_now boolean;
  result jsonb;
BEGIN
  today_date := CURRENT_DATE;
  
  -- Record the ad view
  INSERT INTO user_ad_views (user_id, ad_id, ad_type, viewed_at)
  VALUES (p_user_id, p_ad_id, 'mandatory_bet', now());
  
  -- Count updated ads watched today
  SELECT COUNT(*)::integer INTO ads_watched_count
  FROM user_ad_views
  WHERE user_id = p_user_id
    AND DATE(viewed_at) = today_date
    AND ad_type = 'mandatory_bet';
  
  -- Count bets placed today
  SELECT COUNT(*)::integer INTO bets_placed_today
  FROM bets
  WHERE user_id = p_user_id
    AND DATE(created_at) = today_date;
  
  -- Calculate if user can bet now
  ads_required := LEAST(bets_placed_today + 1, 2);
  can_bet_now := ads_watched_count >= ads_required;
  
  result := jsonb_build_object(
    'success', true,
    'ads_watched', ads_watched_count,
    'ads_required', ads_required,
    'bets_placed', bets_placed_today,
    'can_bet', can_bet_now,
    'message', CASE
      WHEN can_bet_now THEN 'You can now place a bet!'
      ELSE format('Watch %s more ad to unlock betting', ads_required - ads_watched_count)
    END
  );
  
  RETURN result;
END;
$$;
/*
  # Security Fix Part 7: Optimize RLS Policies - Remaining Tables

  1. Changes
    - Optimize auth.uid() calls in remaining RLS policies
    
  2. Tables Updated
    - daily_active_users, ad_impressions, ad_clicks, subscription_events
    - revenue_daily_summary, affiliate_partners, affiliate_clicks
    - affiliate_conversions, odds_comparison_cache, leaderboard_engagement
    - leaderboard_position_changes, responsible_gambling_tools
    - token_transactions, referrals, ad_watches, user_badges
    - daily_token_claims, reward_ad_views, reward_ad_clicks
*/

-- daily_active_users
DROP POLICY IF EXISTS "Admin can view DAU" ON daily_active_users;
CREATE POLICY "Admin can view DAU" ON daily_active_users
  FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM admin_users WHERE user_id = (SELECT auth.uid())));

-- ad_impressions
DROP POLICY IF EXISTS "Users can log ad impressions" ON ad_impressions;
DROP POLICY IF EXISTS "Admin can view ad impressions" ON ad_impressions;

CREATE POLICY "Users can log ad impressions" ON ad_impressions
  FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()));

CREATE POLICY "Admin can view ad impressions" ON ad_impressions
  FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM admin_users WHERE user_id = (SELECT auth.uid())));

-- ad_clicks
DROP POLICY IF EXISTS "Users can log ad clicks" ON ad_clicks;
DROP POLICY IF EXISTS "Admin can view ad clicks" ON ad_clicks;

CREATE POLICY "Users can log ad clicks" ON ad_clicks
  FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()));

CREATE POLICY "Admin can view ad clicks" ON ad_clicks
  FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM admin_users WHERE user_id = (SELECT auth.uid())));

-- subscription_events
DROP POLICY IF EXISTS "Users can log subscription events" ON subscription_events;
DROP POLICY IF EXISTS "Admin can view subscription events" ON subscription_events;

CREATE POLICY "Users can log subscription events" ON subscription_events
  FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()));

CREATE POLICY "Admin can view subscription events" ON subscription_events
  FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM admin_users WHERE user_id = (SELECT auth.uid())));

-- revenue_daily_summary
DROP POLICY IF EXISTS "Admin can view revenue" ON revenue_daily_summary;
CREATE POLICY "Admin can view revenue" ON revenue_daily_summary
  FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM admin_users WHERE user_id = (SELECT auth.uid())));

-- affiliate_partners
DROP POLICY IF EXISTS "Admin can manage partners" ON affiliate_partners;
CREATE POLICY "Admin can manage partners" ON affiliate_partners
  FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM admin_users WHERE user_id = (SELECT auth.uid())));

-- affiliate_clicks
DROP POLICY IF EXISTS "Users can log affiliate clicks" ON affiliate_clicks;
DROP POLICY IF EXISTS "Admin can view affiliate clicks" ON affiliate_clicks;

CREATE POLICY "Users can log affiliate clicks" ON affiliate_clicks
  FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()));

CREATE POLICY "Admin can view affiliate clicks" ON affiliate_clicks
  FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM admin_users WHERE user_id = (SELECT auth.uid())));

-- affiliate_conversions
DROP POLICY IF EXISTS "Admin can manage conversions" ON affiliate_conversions;
CREATE POLICY "Admin can manage conversions" ON affiliate_conversions
  FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM admin_users WHERE user_id = (SELECT auth.uid())));

-- odds_comparison_cache
DROP POLICY IF EXISTS "Admin can manage odds cache" ON odds_comparison_cache;
CREATE POLICY "Admin can manage odds cache" ON odds_comparison_cache
  FOR ALL TO authenticated
  USING (EXISTS (SELECT 1 FROM admin_users WHERE user_id = (SELECT auth.uid())));

-- leaderboard_engagement
DROP POLICY IF EXISTS "Users can log leaderboard views" ON leaderboard_engagement;
DROP POLICY IF EXISTS "Admin can view leaderboard engagement" ON leaderboard_engagement;

CREATE POLICY "Users can log leaderboard views" ON leaderboard_engagement
  FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()));

CREATE POLICY "Admin can view leaderboard engagement" ON leaderboard_engagement
  FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM admin_users WHERE user_id = (SELECT auth.uid())));

-- leaderboard_position_changes
DROP POLICY IF EXISTS "Admin can view position changes" ON leaderboard_position_changes;
CREATE POLICY "Admin can view position changes" ON leaderboard_position_changes
  FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM admin_users WHERE user_id = (SELECT auth.uid())));

-- responsible_gambling_tools
DROP POLICY IF EXISTS "Users can view own gambling tools usage" ON responsible_gambling_tools;
DROP POLICY IF EXISTS "Users can insert own gambling tools usage" ON responsible_gambling_tools;

CREATE POLICY "Users can view own gambling tools usage" ON responsible_gambling_tools
  FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE POLICY "Users can insert own gambling tools usage" ON responsible_gambling_tools
  FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()));

-- token_transactions
DROP POLICY IF EXISTS "Users can view own transactions" ON token_transactions;
DROP POLICY IF EXISTS "Users can insert own transactions" ON token_transactions;

CREATE POLICY "Users can view own transactions" ON token_transactions
  FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE POLICY "Users can insert own transactions" ON token_transactions
  FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()));

-- referrals
DROP POLICY IF EXISTS "Users can view referrals they made" ON referrals;
DROP POLICY IF EXISTS "Users can insert referrals" ON referrals;

CREATE POLICY "Users can view referrals they made" ON referrals
  FOR SELECT TO authenticated
  USING (referrer_id = (SELECT auth.uid()));

CREATE POLICY "Users can insert referrals" ON referrals
  FOR INSERT TO authenticated
  WITH CHECK (referrer_id = (SELECT auth.uid()));

-- ad_watches
DROP POLICY IF EXISTS "Users can view own ad watches" ON ad_watches;
DROP POLICY IF EXISTS "Users can insert own ad watches" ON ad_watches;

CREATE POLICY "Users can view own ad watches" ON ad_watches
  FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE POLICY "Users can insert own ad watches" ON ad_watches
  FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()));

-- user_badges
DROP POLICY IF EXISTS "System can insert user badges" ON user_badges;
CREATE POLICY "System can insert user badges" ON user_badges
  FOR INSERT TO authenticated
  WITH CHECK ((SELECT auth.uid()) IS NOT NULL);

-- daily_token_claims
DROP POLICY IF EXISTS "Users can view own claims" ON daily_token_claims;
DROP POLICY IF EXISTS "Users can insert own claims" ON daily_token_claims;

CREATE POLICY "Users can view own claims" ON daily_token_claims
  FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE POLICY "Users can insert own claims" ON daily_token_claims
  FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()));

-- reward_ad_views
DROP POLICY IF EXISTS "Users can view own reward ad views" ON reward_ad_views;
DROP POLICY IF EXISTS "Users can create own reward ad views" ON reward_ad_views;
DROP POLICY IF EXISTS "Users can update own reward ad views" ON reward_ad_views;

CREATE POLICY "Users can view own reward ad views" ON reward_ad_views
  FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE POLICY "Users can create own reward ad views" ON reward_ad_views
  FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()));

CREATE POLICY "Users can update own reward ad views" ON reward_ad_views
  FOR UPDATE TO authenticated
  USING (user_id = (SELECT auth.uid()));

-- reward_ad_clicks
DROP POLICY IF EXISTS "Users can view own reward ad clicks" ON reward_ad_clicks;
DROP POLICY IF EXISTS "Users can create own reward ad clicks" ON reward_ad_clicks;

CREATE POLICY "Users can view own reward ad clicks" ON reward_ad_clicks
  FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()));

CREATE POLICY "Users can create own reward ad clicks" ON reward_ad_clicks
  FOR INSERT TO authenticated
  WITH CHECK (user_id = (SELECT auth.uid()));

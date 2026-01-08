/*
  # Analytics and Affiliate System Database Schema

  ## Overview
  Complete analytics tracking, monetization metrics, and affiliate system for betting app.
  Admin-only analytics dashboard with UK bookmaker affiliate integration.

  ## New Tables

  ### User Analytics
  1. `user_sessions`
     - Tracks user session data with start/end times and platform info
     - Columns: id, user_id, session_id, start_time, end_time, platform, app_version

  2. `daily_active_users`
     - Daily summary of user activity metrics
     - Columns: date, unique_users, new_users, returning_users

  3. `user_activity_log`
     - Detailed event tracking for user actions
     - Columns: id, user_id, action_type, screen_name, metadata, timestamp

  4. `user_retention_cohorts`
     - Cohort-based retention analysis
     - Columns: cohort_date, total_users, day_1, day_7, day_30, day_90

  ### Monetization Tracking
  5. `ad_impressions`
     - Ad impression tracking with revenue estimates
     - Columns: id, user_id, ad_unit_id, ad_network, placement, revenue_estimate, timestamp

  6. `ad_clicks`
     - Ad click tracking
     - Columns: id, impression_id, user_id, ad_type, revenue, timestamp

  7. `subscription_events`
     - Subscription lifecycle tracking
     - Columns: id, user_id, event_type, plan_id, price, timestamp

  8. `revenue_daily_summary`
     - Daily revenue aggregation across all sources
     - Columns: date, ad_revenue, subscription_revenue, affiliate_revenue, total_revenue

  ### Affiliate System
  9. `affiliate_partners`
     - UK bookmaker partnership configuration
     - Columns: id, partner_name, bookmaker_name, logo_url, commission_rate, tracking_url, is_active

  10. `affiliate_clicks`
      - Track every affiliate link click
      - Columns: id, user_id, bet_id, bookmaker_id, timestamp, device_type

  11. `affiliate_conversions`
      - Track conversions and commissions
      - Columns: id, click_id, conversion_date, commission_amount, status

  12. `odds_comparison_cache`
      - Cache best odds from bookmakers
      - Columns: id, bet_type, bookmaker_id, odds_value, affiliate_url, last_updated

  ### Leaderboard Analytics
  13. `leaderboard_engagement`
      - Track leaderboard interaction
      - Columns: id, user_id, league_id, views_count, time_spent, date

  14. `leaderboard_position_changes`
      - Track competitive position movements
      - Columns: id, user_id, league_id, old_position, new_position, timestamp

  ### User Preferences
  15. `user_preferences`
      - User settings including affiliate opt-out
      - Columns: user_id, show_affiliate_offers, marketing_consent, created_at, updated_at

  ## Security
  - RLS enabled on all tables
  - Admin-only access for analytics tables
  - Users can read/update their own preferences
*/

-- User Sessions Tracking
CREATE TABLE IF NOT EXISTS user_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  session_id text NOT NULL,
  start_time timestamptz NOT NULL DEFAULT now(),
  end_time timestamptz,
  platform text NOT NULL,
  app_version text,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE user_sessions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admin can view all sessions"
  ON user_sessions FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM auth.users
      WHERE auth.uid() = id
      AND raw_app_meta_data->>'role' = 'admin'
    )
  );

-- Daily Active Users Summary
CREATE TABLE IF NOT EXISTS daily_active_users (
  date date PRIMARY KEY,
  unique_users integer DEFAULT 0,
  new_users integer DEFAULT 0,
  returning_users integer DEFAULT 0,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE daily_active_users ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admin can view DAU"
  ON daily_active_users FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM auth.users
      WHERE auth.uid() = id
      AND raw_app_meta_data->>'role' = 'admin'
    )
  );

-- User Activity Log
CREATE TABLE IF NOT EXISTS user_activity_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  action_type text NOT NULL,
  screen_name text,
  metadata jsonb DEFAULT '{}'::jsonb,
  timestamp timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_activity_log_user_time ON user_activity_log(user_id, timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_activity_log_action ON user_activity_log(action_type, timestamp DESC);

ALTER TABLE user_activity_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can log their own activity"
  ON user_activity_log FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Admin can view all activity"
  ON user_activity_log FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM auth.users
      WHERE auth.uid() = id
      AND raw_app_meta_data->>'role' = 'admin'
    )
  );

-- User Retention Cohorts
CREATE TABLE IF NOT EXISTS user_retention_cohorts (
  cohort_date date PRIMARY KEY,
  total_users integer DEFAULT 0,
  day_1_retention numeric(5,2) DEFAULT 0,
  day_7_retention numeric(5,2) DEFAULT 0,
  day_30_retention numeric(5,2) DEFAULT 0,
  day_90_retention numeric(5,2) DEFAULT 0,
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE user_retention_cohorts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admin can view retention"
  ON user_retention_cohorts FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM auth.users
      WHERE auth.uid() = id
      AND raw_app_meta_data->>'role' = 'admin'
    )
  );

-- Ad Impressions
CREATE TABLE IF NOT EXISTS ad_impressions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  ad_unit_id text NOT NULL,
  ad_network text NOT NULL,
  placement text NOT NULL,
  revenue_estimate numeric(10,4) DEFAULT 0,
  timestamp timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_ad_impressions_time ON ad_impressions(timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_ad_impressions_user ON ad_impressions(user_id);

ALTER TABLE ad_impressions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can log ad impressions"
  ON ad_impressions FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Admin can view ad impressions"
  ON ad_impressions FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM auth.users
      WHERE auth.uid() = id
      AND raw_app_meta_data->>'role' = 'admin'
    )
  );

-- Ad Clicks
CREATE TABLE IF NOT EXISTS ad_clicks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  impression_id uuid REFERENCES ad_impressions(id),
  user_id uuid NOT NULL,
  ad_type text NOT NULL,
  revenue numeric(10,4) DEFAULT 0,
  timestamp timestamptz DEFAULT now()
);

ALTER TABLE ad_clicks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can log ad clicks"
  ON ad_clicks FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Admin can view ad clicks"
  ON ad_clicks FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM auth.users
      WHERE auth.uid() = id
      AND raw_app_meta_data->>'role' = 'admin'
    )
  );

-- Subscription Events
CREATE TABLE IF NOT EXISTS subscription_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  event_type text NOT NULL,
  plan_id text NOT NULL,
  price numeric(10,2) NOT NULL,
  timestamp timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_subscription_events_user ON subscription_events(user_id, timestamp DESC);

ALTER TABLE subscription_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can log subscription events"
  ON subscription_events FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Admin can view subscription events"
  ON subscription_events FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM auth.users
      WHERE auth.uid() = id
      AND raw_app_meta_data->>'role' = 'admin'
    )
  );

-- Revenue Daily Summary
CREATE TABLE IF NOT EXISTS revenue_daily_summary (
  date date PRIMARY KEY,
  ad_revenue numeric(10,2) DEFAULT 0,
  subscription_revenue numeric(10,2) DEFAULT 0,
  affiliate_revenue numeric(10,2) DEFAULT 0,
  total_revenue numeric(10,2) DEFAULT 0,
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE revenue_daily_summary ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admin can view revenue"
  ON revenue_daily_summary FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM auth.users
      WHERE auth.uid() = id
      AND raw_app_meta_data->>'role' = 'admin'
    )
  );

-- Affiliate Partners (UK Bookmakers)
CREATE TABLE IF NOT EXISTS affiliate_partners (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  partner_name text NOT NULL,
  bookmaker_name text NOT NULL,
  logo_url text,
  commission_rate numeric(5,2) NOT NULL,
  tracking_url text NOT NULL,
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE affiliate_partners ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view active partners"
  ON affiliate_partners FOR SELECT
  TO authenticated
  USING (is_active = true);

CREATE POLICY "Admin can manage partners"
  ON affiliate_partners FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM auth.users
      WHERE auth.uid() = id
      AND raw_app_meta_data->>'role' = 'admin'
    )
  );

-- Affiliate Clicks
CREATE TABLE IF NOT EXISTS affiliate_clicks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  bet_id uuid,
  bookmaker_id uuid REFERENCES affiliate_partners(id),
  timestamp timestamptz DEFAULT now(),
  device_type text
);

CREATE INDEX IF NOT EXISTS idx_affiliate_clicks_user ON affiliate_clicks(user_id, timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_affiliate_clicks_bookmaker ON affiliate_clicks(bookmaker_id, timestamp DESC);

ALTER TABLE affiliate_clicks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can log affiliate clicks"
  ON affiliate_clicks FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Admin can view affiliate clicks"
  ON affiliate_clicks FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM auth.users
      WHERE auth.uid() = id
      AND raw_app_meta_data->>'role' = 'admin'
    )
  );

-- Affiliate Conversions
CREATE TABLE IF NOT EXISTS affiliate_conversions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  click_id uuid REFERENCES affiliate_clicks(id),
  conversion_date timestamptz DEFAULT now(),
  commission_amount numeric(10,2) NOT NULL,
  status text DEFAULT 'pending'
);

ALTER TABLE affiliate_conversions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admin can manage conversions"
  ON affiliate_conversions FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM auth.users
      WHERE auth.uid() = id
      AND raw_app_meta_data->>'role' = 'admin'
    )
  );

-- Odds Comparison Cache
CREATE TABLE IF NOT EXISTS odds_comparison_cache (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  bet_type text NOT NULL,
  bookmaker_id uuid REFERENCES affiliate_partners(id),
  odds_value numeric(10,2) NOT NULL,
  affiliate_url text NOT NULL,
  last_updated timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_odds_cache_bet_type ON odds_comparison_cache(bet_type, last_updated DESC);

ALTER TABLE odds_comparison_cache ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view odds cache"
  ON odds_comparison_cache FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Admin can manage odds cache"
  ON odds_comparison_cache FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM auth.users
      WHERE auth.uid() = id
      AND raw_app_meta_data->>'role' = 'admin'
    )
  );

-- Leaderboard Engagement
CREATE TABLE IF NOT EXISTS leaderboard_engagement (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  league_id uuid,
  views_count integer DEFAULT 1,
  time_spent integer DEFAULT 0,
  date date DEFAULT CURRENT_DATE
);

CREATE INDEX IF NOT EXISTS idx_leaderboard_engagement_user ON leaderboard_engagement(user_id, date DESC);

ALTER TABLE leaderboard_engagement ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can log leaderboard views"
  ON leaderboard_engagement FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Admin can view leaderboard engagement"
  ON leaderboard_engagement FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM auth.users
      WHERE auth.uid() = id
      AND raw_app_meta_data->>'role' = 'admin'
    )
  );

-- Leaderboard Position Changes
CREATE TABLE IF NOT EXISTS leaderboard_position_changes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  league_id uuid,
  old_position integer,
  new_position integer,
  timestamp timestamptz DEFAULT now()
);

ALTER TABLE leaderboard_position_changes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admin can view position changes"
  ON leaderboard_position_changes FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM auth.users
      WHERE auth.uid() = id
      AND raw_app_meta_data->>'role' = 'admin'
    )
  );

-- User Preferences
CREATE TABLE IF NOT EXISTS user_preferences (
  user_id uuid PRIMARY KEY,
  show_affiliate_offers boolean DEFAULT true,
  marketing_consent boolean DEFAULT false,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE user_preferences ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own preferences"
  ON user_preferences FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own preferences"
  ON user_preferences FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own preferences"
  ON user_preferences FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Insert sample UK bookmakers
INSERT INTO affiliate_partners (partner_name, bookmaker_name, logo_url, commission_rate, tracking_url, is_active)
VALUES
  ('Bet365', 'Bet365', 'https://via.placeholder.com/100x40?text=Bet365', 25.00, 'https://bet365.com', true),
  ('William Hill', 'William Hill', 'https://via.placeholder.com/100x40?text=William+Hill', 30.00, 'https://williamhill.com', true),
  ('Ladbrokes', 'Ladbrokes', 'https://via.placeholder.com/100x40?text=Ladbrokes', 28.00, 'https://ladbrokes.com', true),
  ('Paddy Power', 'Paddy Power', 'https://via.placeholder.com/100x40?text=Paddy+Power', 32.00, 'https://paddypower.com', true),
  ('Betfair', 'Betfair', 'https://via.placeholder.com/100x40?text=Betfair', 35.00, 'https://betfair.com', true)
ON CONFLICT DO NOTHING;

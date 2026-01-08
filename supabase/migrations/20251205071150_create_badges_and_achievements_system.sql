/*
  # Badges and Achievements System

  1. New Tables
    - `badges`
      - `id` (uuid, primary key)
      - `name` (text) - Badge name
      - `description` (text) - Badge description
      - `badge_type` (text) - Type: streak, win, odds, tokens
      - `criteria_value` (numeric) - Required value to earn badge
      - `icon` (text) - Icon identifier
      - `tier` (text) - bronze, silver, gold, platinum
      - `created_at` (timestamptz)
    
    - `user_badges`
      - `id` (uuid, primary key)
      - `user_id` (uuid, foreign key)
      - `badge_id` (uuid, foreign key)
      - `earned_at` (timestamptz)
      - `month_earned` (text) - For monthly badges (format: YYYY-MM)
      - `achievement_value` (numeric) - The actual value achieved
    
    - `user_stats`
      - `id` (uuid, primary key)
      - `user_id` (uuid, foreign key)
      - `current_streak` (integer) - Current login streak
      - `longest_streak` (integer) - Longest login streak ever
      - `last_login_date` (date) - Last login date
      - `current_month_biggest_win` (numeric) - Biggest win this month
      - `current_month_biggest_odds` (numeric) - Biggest odds this month
      - `current_month_tokens_won` (numeric) - Total tokens won this month
      - `updated_at` (timestamptz)

  2. Security
    - Enable RLS on all tables
    - Users can read all badges
    - Users can read their own badges and stats
    - Only authenticated users can have stats tracked
*/

-- Create badges table
CREATE TABLE IF NOT EXISTS badges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text NOT NULL,
  badge_type text NOT NULL CHECK (badge_type IN ('streak', 'win', 'odds', 'tokens')),
  criteria_value numeric NOT NULL,
  icon text NOT NULL,
  tier text NOT NULL CHECK (tier IN ('bronze', 'silver', 'gold', 'platinum')),
  created_at timestamptz DEFAULT now()
);

-- Create user_badges table
CREATE TABLE IF NOT EXISTS user_badges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  badge_id uuid NOT NULL REFERENCES badges(id) ON DELETE CASCADE,
  earned_at timestamptz DEFAULT now(),
  month_earned text,
  achievement_value numeric,
  UNIQUE(user_id, badge_id, month_earned)
);

-- Create user_stats table
CREATE TABLE IF NOT EXISTS user_stats (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE UNIQUE,
  current_streak integer DEFAULT 0,
  longest_streak integer DEFAULT 0,
  last_login_date date,
  current_month_biggest_win numeric DEFAULT 0,
  current_month_biggest_odds numeric DEFAULT 0,
  current_month_tokens_won numeric DEFAULT 0,
  updated_at timestamptz DEFAULT now()
);

-- Enable RLS
ALTER TABLE badges ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_badges ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_stats ENABLE ROW LEVEL SECURITY;

-- Badges policies (public read)
CREATE POLICY "Anyone can view badges"
  ON badges FOR SELECT
  TO authenticated
  USING (true);

-- User badges policies
CREATE POLICY "Users can view all user badges"
  ON user_badges FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "System can insert user badges"
  ON user_badges FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

-- User stats policies
CREATE POLICY "Users can view their own stats"
  ON user_stats FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own stats"
  ON user_stats FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own stats"
  ON user_stats FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Insert default badges
INSERT INTO badges (name, description, badge_type, criteria_value, icon, tier) VALUES
  -- Streak badges
  ('Week Warrior', 'Log in for 7 consecutive days', 'streak', 7, 'flame', 'bronze'),
  ('Month Master', 'Log in for 30 consecutive days', 'streak', 30, 'flame', 'silver'),
  ('Quarter Champion', 'Log in for 90 consecutive days', 'streak', 90, 'flame', 'gold'),
  ('Year Legend', 'Log in for 365 consecutive days', 'streak', 365, 'flame', 'platinum'),
  
  -- Win badges (monthly)
  ('Big Winner', 'Win 1,000 tokens in a single bet this month', 'win', 1000, 'trophy', 'bronze'),
  ('Mega Winner', 'Win 5,000 tokens in a single bet this month', 'win', 5000, 'trophy', 'silver'),
  ('Epic Winner', 'Win 10,000 tokens in a single bet this month', 'win', 10000, 'trophy', 'gold'),
  ('Legendary Winner', 'Win 50,000 tokens in a single bet this month', 'win', 50000, 'trophy', 'platinum'),
  
  -- Odds badges (monthly)
  ('Risk Taker', 'Win a bet with odds of 5.0 or higher this month', 'odds', 5.0, 'target', 'bronze'),
  ('Daredevil', 'Win a bet with odds of 10.0 or higher this month', 'odds', 10.0, 'target', 'silver'),
  ('High Roller', 'Win a bet with odds of 20.0 or higher this month', 'odds', 20.0, 'target', 'gold'),
  ('Miracle Maker', 'Win a bet with odds of 50.0 or higher this month', 'odds', 50.0, 'target', 'platinum'),
  
  -- Total tokens won badges (monthly)
  ('Token Collector', 'Win 10,000 total tokens this month', 'tokens', 10000, 'coins', 'bronze'),
  ('Token Hoarder', 'Win 50,000 total tokens this month', 'tokens', 50000, 'coins', 'silver'),
  ('Token Tycoon', 'Win 100,000 total tokens this month', 'tokens', 100000, 'coins', 'gold'),
  ('Token Emperor', 'Win 500,000 total tokens this month', 'tokens', 500000, 'coins', 'platinum')
ON CONFLICT DO NOTHING;

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_user_badges_user_id ON user_badges(user_id);
CREATE INDEX IF NOT EXISTS idx_user_badges_badge_id ON user_badges(badge_id);
CREATE INDEX IF NOT EXISTS idx_user_badges_month ON user_badges(month_earned);
CREATE INDEX IF NOT EXISTS idx_user_stats_user_id ON user_stats(user_id);
CREATE INDEX IF NOT EXISTS idx_badges_type ON badges(badge_type);
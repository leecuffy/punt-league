/*
  # Sportsbook Database Schema

  ## Overview
  Complete database schema for a sportsbook application with betting, community features, and analytics.

  ## 1. New Tables

  ### Core User Tables
  - `user_profiles`
    - `id` (uuid, FK to auth.users)
    - `username` (text, unique)
    - `display_name` (text)
    - `avatar_url` (text)
    - `total_winnings` (numeric)
    - `total_losses` (numeric)
    - `win_rate` (numeric)
    - `created_at` (timestamptz)

  ### Sports & Events Tables
  - `sports`
    - `id` (uuid, primary key)
    - `name` (text) - e.g., "Football", "Basketball", "Horse Racing"
    - `icon` (text)
    - `is_active` (boolean)

  - `events`
    - `id` (uuid, primary key)
    - `sport_id` (uuid, FK to sports)
    - `event_type` (text) - "match", "race", "game"
    - `home_team` (text)
    - `away_team` (text)
    - `event_name` (text)
    - `start_time` (timestamptz)
    - `status` (text) - "upcoming", "live", "finished"
    - `venue` (text)
    - `league` (text)
    - `created_at` (timestamptz)

  ### Odds Tables
  - `bookmakers`
    - `id` (uuid, primary key)
    - `name` (text)
    - `logo_url` (text)
    - `website_url` (text)
    - `is_active` (boolean)

  - `odds`
    - `id` (uuid, primary key)
    - `event_id` (uuid, FK to events)
    - `bookmaker_id` (uuid, FK to bookmakers)
    - `market_type` (text) - "moneyline", "spread", "total", "winner"
    - `selection` (text) - "home", "away", "over", "under"
    - `odds_value` (numeric)
    - `updated_at` (timestamptz)

  ### Betting Tables
  - `bets`
    - `id` (uuid, primary key)
    - `user_id` (uuid, FK to auth.users)
    - `event_id` (uuid, FK to events)
    - `bookmaker_id` (uuid, FK to bookmakers)
    - `market_type` (text)
    - `selection` (text)
    - `odds_value` (numeric)
    - `stake_amount` (numeric)
    - `potential_payout` (numeric)
    - `status` (text) - "pending", "won", "lost", "void"
    - `placed_at` (timestamptz)
    - `settled_at` (timestamptz)

  ### Community Tables
  - `follows`
    - `follower_id` (uuid, FK to auth.users)
    - `following_id` (uuid, FK to auth.users)
    - `created_at` (timestamptz)

  - `bet_shares`
    - `id` (uuid, primary key)
    - `bet_id` (uuid, FK to bets)
    - `user_id` (uuid, FK to auth.users)
    - `comment` (text)
    - `is_public` (boolean)
    - `likes_count` (integer)
    - `created_at` (timestamptz)

  - `leaderboards`
    - `id` (uuid, primary key)
    - `user_id` (uuid, FK to auth.users)
    - `period` (text) - "daily", "weekly", "monthly", "all-time"
    - `total_profit` (numeric)
    - `total_bets` (integer)
    - `win_rate` (numeric)
    - `rank` (integer)
    - `updated_at` (timestamptz)

  ## 2. Security
  - Enable RLS on all tables
  - Users can read all public data (events, odds, sports)
  - Users can only read/write their own bets and profile
  - Users can read public bet shares
  - Users can manage their own follows
*/

-- Create sports table
CREATE TABLE IF NOT EXISTS sports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  icon text,
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE sports ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view active sports"
  ON sports FOR SELECT
  USING (is_active = true);

-- Create events table
CREATE TABLE IF NOT EXISTS events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sport_id uuid REFERENCES sports(id) ON DELETE CASCADE,
  event_type text NOT NULL,
  home_team text,
  away_team text,
  event_name text NOT NULL,
  start_time timestamptz NOT NULL,
  status text DEFAULT 'upcoming',
  venue text,
  league text,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view events"
  ON events FOR SELECT
  USING (true);

-- Create bookmakers table
CREATE TABLE IF NOT EXISTS bookmakers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  logo_url text,
  website_url text,
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE bookmakers ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view active bookmakers"
  ON bookmakers FOR SELECT
  USING (is_active = true);

-- Create odds table
CREATE TABLE IF NOT EXISTS odds (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid REFERENCES events(id) ON DELETE CASCADE,
  bookmaker_id uuid REFERENCES bookmakers(id) ON DELETE CASCADE,
  market_type text NOT NULL,
  selection text NOT NULL,
  odds_value numeric NOT NULL,
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE odds ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view odds"
  ON odds FOR SELECT
  USING (true);

-- Create user profiles table
CREATE TABLE IF NOT EXISTS user_profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username text UNIQUE,
  display_name text,
  avatar_url text,
  total_winnings numeric DEFAULT 0,
  total_losses numeric DEFAULT 0,
  win_rate numeric DEFAULT 0,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE user_profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view all profiles"
  ON user_profiles FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Users can update own profile"
  ON user_profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

CREATE POLICY "Users can insert own profile"
  ON user_profiles FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = id);

-- Create bets table
CREATE TABLE IF NOT EXISTS bets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  event_id uuid REFERENCES events(id) ON DELETE CASCADE,
  bookmaker_id uuid REFERENCES bookmakers(id) ON DELETE CASCADE,
  market_type text NOT NULL,
  selection text NOT NULL,
  odds_value numeric NOT NULL,
  stake_amount numeric NOT NULL,
  potential_payout numeric NOT NULL,
  status text DEFAULT 'pending',
  placed_at timestamptz DEFAULT now(),
  settled_at timestamptz
);

ALTER TABLE bets ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own bets"
  ON bets FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own bets"
  ON bets FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own bets"
  ON bets FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Create follows table
CREATE TABLE IF NOT EXISTS follows (
  follower_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  following_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz DEFAULT now(),
  PRIMARY KEY (follower_id, following_id)
);

ALTER TABLE follows ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view all follows"
  ON follows FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Users can manage own follows"
  ON follows FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = follower_id);

CREATE POLICY "Users can delete own follows"
  ON follows FOR DELETE
  TO authenticated
  USING (auth.uid() = follower_id);

-- Create bet shares table
CREATE TABLE IF NOT EXISTS bet_shares (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  bet_id uuid REFERENCES bets(id) ON DELETE CASCADE,
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  comment text,
  is_public boolean DEFAULT true,
  likes_count integer DEFAULT 0,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE bet_shares ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view public bet shares"
  ON bet_shares FOR SELECT
  TO authenticated
  USING (is_public = true OR auth.uid() = user_id);

CREATE POLICY "Users can create own bet shares"
  ON bet_shares FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own bet shares"
  ON bet_shares FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Create leaderboards table
CREATE TABLE IF NOT EXISTS leaderboards (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  period text NOT NULL,
  total_profit numeric DEFAULT 0,
  total_bets integer DEFAULT 0,
  win_rate numeric DEFAULT 0,
  rank integer,
  updated_at timestamptz DEFAULT now(),
  UNIQUE(user_id, period)
);

ALTER TABLE leaderboards ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view leaderboards"
  ON leaderboards FOR SELECT
  TO authenticated
  USING (true);

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_events_start_time ON events(start_time);
CREATE INDEX IF NOT EXISTS idx_events_status ON events(status);
CREATE INDEX IF NOT EXISTS idx_odds_event_id ON odds(event_id);
CREATE INDEX IF NOT EXISTS idx_bets_user_id ON bets(user_id);
CREATE INDEX IF NOT EXISTS idx_bets_status ON bets(status);

-- Insert sample sports
INSERT INTO sports (name, icon, is_active) VALUES
  ('Football', '⚽', true),
  ('Basketball', '🏀', true),
  ('Baseball', '⚾', true),
  ('Horse Racing', '🏇', true),
  ('Tennis', '🎾', true),
  ('Boxing', '🥊', true)
ON CONFLICT DO NOTHING;

-- Insert sample bookmakers
INSERT INTO bookmakers (name, logo_url, website_url, is_active) VALUES
  ('DraftKings', 'https://via.placeholder.com/100x100?text=DK', 'https://draftkings.com', true),
  ('FanDuel', 'https://via.placeholder.com/100x100?text=FD', 'https://fanduel.com', true),
  ('BetMGM', 'https://via.placeholder.com/100x100?text=MGM', 'https://betmgm.com', true),
  ('Caesars', 'https://via.placeholder.com/100x100?text=CZR', 'https://caesars.com', true),
  ('PointsBet', 'https://via.placeholder.com/100x100?text=PB', 'https://pointsbet.com', true)
ON CONFLICT DO NOTHING;
/*
  # Create Racing System

  1. New Tables
    - `racing_venues`
      - `id` (uuid, primary key)
      - `name` (text) - Venue name (e.g., "Sedgefield", "Exeter")
      - `country` (text) - Country code (e.g., "UK", "IE")
      - `track_type` (text) - Type of track (e.g., "Flat", "Jumps", "All-Weather")
      - `created_at` (timestamptz)
    
    - `race_meetings`
      - `id` (uuid, primary key)
      - `venue_id` (uuid, foreign key to racing_venues)
      - `meeting_date` (date) - Date of the race meeting
      - `ground_condition` (text) - Track condition (e.g., "Soft", "Good to Soft", "Firm")
      - `total_races` (integer) - Number of races at this meeting
      - `features` (jsonb) - Special features (e.g., {"fixed_prices": true, "place_boost": true})
      - `is_active` (boolean) - Whether meeting is currently active
      - `created_at` (timestamptz)
    
    - `races`
      - `id` (uuid, primary key)
      - `meeting_id` (uuid, foreign key to race_meetings)
      - `race_number` (integer) - Race number in the meeting
      - `post_time` (timestamptz) - Scheduled race start time
      - `status` (text) - Race status ("upcoming", "off", "result", "cancelled")
      - `race_name` (text) - Name of the race
      - `distance` (text) - Race distance (e.g., "2m 4f")
      - `prize_money` (integer) - Prize money in local currency
      - `runners_count` (integer) - Number of horses/runners
      - `result_data` (jsonb) - Race results when finished
      - `created_at` (timestamptz)
      - `updated_at` (timestamptz)
    
    - `race_bets`
      - `id` (uuid, primary key)
      - `user_id` (uuid, foreign key to auth.users)
      - `race_id` (uuid, foreign key to races)
      - `bet_type` (text) - Type of bet ("win", "place", "each_way")
      - `selection` (text) - Horse/runner selected
      - `stake_tokens` (integer) - Tokens wagered
      - `odds` (decimal) - Odds at time of bet
      - `potential_return` (decimal) - Potential token return
      - `status` (text) - Bet status ("pending", "won", "lost", "void")
      - `settled_at` (timestamptz) - When bet was settled
      - `return_tokens` (integer) - Actual tokens returned
      - `created_at` (timestamptz)

  2. Security
    - Enable RLS on all tables
    - Users can view all racing data
    - Users can only manage their own bets
    - Only authenticated users can place bets

  3. Indexes
    - Index on meeting_date for fast date queries
    - Index on race post_time for sorting
    - Index on user_id for user bet history
*/

-- Create racing venues table
CREATE TABLE IF NOT EXISTS racing_venues (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  country text NOT NULL DEFAULT 'UK',
  track_type text NOT NULL DEFAULT 'Jumps',
  created_at timestamptz DEFAULT now()
);

-- Create race meetings table
CREATE TABLE IF NOT EXISTS race_meetings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  venue_id uuid REFERENCES racing_venues(id) ON DELETE CASCADE,
  meeting_date date NOT NULL,
  ground_condition text DEFAULT 'Good',
  total_races integer DEFAULT 0,
  features jsonb DEFAULT '{}',
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now()
);

-- Create races table
CREATE TABLE IF NOT EXISTS races (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  meeting_id uuid REFERENCES race_meetings(id) ON DELETE CASCADE,
  race_number integer NOT NULL,
  post_time timestamptz NOT NULL,
  status text DEFAULT 'upcoming' CHECK (status IN ('upcoming', 'off', 'result', 'cancelled')),
  race_name text,
  distance text,
  prize_money integer DEFAULT 0,
  runners_count integer DEFAULT 0,
  result_data jsonb,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create race bets table
CREATE TABLE IF NOT EXISTS race_bets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  race_id uuid REFERENCES races(id) ON DELETE CASCADE,
  bet_type text DEFAULT 'win' CHECK (bet_type IN ('win', 'place', 'each_way')),
  selection text NOT NULL,
  stake_tokens integer NOT NULL CHECK (stake_tokens > 0),
  odds decimal(10,2) NOT NULL CHECK (odds > 0),
  potential_return decimal(10,2) NOT NULL,
  status text DEFAULT 'pending' CHECK (status IN ('pending', 'won', 'lost', 'void')),
  settled_at timestamptz,
  return_tokens integer DEFAULT 0,
  created_at timestamptz DEFAULT now()
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_race_meetings_date ON race_meetings(meeting_date);
CREATE INDEX IF NOT EXISTS idx_races_post_time ON races(post_time);
CREATE INDEX IF NOT EXISTS idx_race_bets_user_id ON race_bets(user_id);
CREATE INDEX IF NOT EXISTS idx_race_bets_race_id ON race_bets(race_id);

-- Enable RLS
ALTER TABLE racing_venues ENABLE ROW LEVEL SECURITY;
ALTER TABLE race_meetings ENABLE ROW LEVEL SECURITY;
ALTER TABLE races ENABLE ROW LEVEL SECURITY;
ALTER TABLE race_bets ENABLE ROW LEVEL SECURITY;

-- RLS Policies for racing_venues
CREATE POLICY "Anyone can view racing venues"
  ON racing_venues FOR SELECT
  TO public
  USING (true);

-- RLS Policies for race_meetings
CREATE POLICY "Anyone can view race meetings"
  ON race_meetings FOR SELECT
  TO public
  USING (true);

-- RLS Policies for races
CREATE POLICY "Anyone can view races"
  ON races FOR SELECT
  TO public
  USING (true);

-- RLS Policies for race_bets
CREATE POLICY "Users can view own race bets"
  ON race_bets FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY "Users can create own race bets"
  ON race_bets FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);
/*
  # Add Results and Player Stats Tables

  ## Overview
  Extends the sportsbook schema with results tracking and player statistics for multi-sport support (soccer, darts, golf, etc.)

  ## 1. New Tables

  ### results
  - `id` (uuid, primary key)
  - `event_id` (uuid, FK to events)
  - `final_score` (text) - e.g., "2-1", "180s count", "golf strokes"
  - `home_score` (integer) - for team sports
  - `away_score` (integer) - for team sports
  - `status` (text) - "completed", "live", "cancelled"
  - `winner` (text) - "home", "away", "draw", or player name
  - `completed_at` (timestamptz)
  - `created_at` (timestamptz)

  ### players
  - `id` (uuid, primary key)
  - `name` (text)
  - `sport_id` (uuid, FK to sports)
  - `team` (text) - optional, for team sports
  - `position` (text) - optional
  - `image_url` (text)
  - `created_at` (timestamptz)

  ### player_stats
  - `id` (uuid, primary key)
  - `player_id` (uuid, FK to players)
  - `event_id` (uuid, FK to events)
  - `stat_type` (text) - "goals", "assists", "180s", "strokes", "eagles", "birdies"
  - `value` (numeric) - the statistic value
  - `created_at` (timestamptz)

  ## 2. Security
  - Enable RLS on all tables
  - Anyone can view results and player stats (read-only public data)
  - Admin operations protected

  ## 3. Notes
  - Supports multiple sports: soccer (goals/assists), darts (180s/checkouts), golf (strokes/eagles)
  - Final score can be formatted per sport (e.g., "2-1" for soccer, "3-0" for sets)
  - Player stats are flexible to accommodate different sports metrics
*/

-- Create results table
CREATE TABLE IF NOT EXISTS results (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid REFERENCES events(id) ON DELETE CASCADE NOT NULL,
  final_score text,
  home_score integer,
  away_score integer,
  status text DEFAULT 'completed',
  winner text,
  completed_at timestamptz DEFAULT now(),
  created_at timestamptz DEFAULT now(),
  UNIQUE(event_id)
);

ALTER TABLE results ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view results"
  ON results FOR SELECT
  USING (true);

-- Create players table
CREATE TABLE IF NOT EXISTS players (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  sport_id uuid REFERENCES sports(id) ON DELETE CASCADE,
  team text,
  position text,
  image_url text,
  country text,
  date_of_birth date,
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  UNIQUE(name, sport_id)
);

ALTER TABLE players ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view active players"
  ON players FOR SELECT
  USING (is_active = true);

-- Create player_stats table
CREATE TABLE IF NOT EXISTS player_stats (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  player_id uuid REFERENCES players(id) ON DELETE CASCADE NOT NULL,
  event_id uuid REFERENCES events(id) ON DELETE CASCADE NOT NULL,
  stat_type text NOT NULL,
  value numeric NOT NULL DEFAULT 0,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE player_stats ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view player stats"
  ON player_stats FOR SELECT
  USING (true);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_results_event_id ON results(event_id);
CREATE INDEX IF NOT EXISTS idx_results_status ON results(status);
CREATE INDEX IF NOT EXISTS idx_players_sport_id ON players(sport_id);
CREATE INDEX IF NOT EXISTS idx_players_team ON players(team);
CREATE INDEX IF NOT EXISTS idx_player_stats_player_id ON player_stats(player_id);
CREATE INDEX IF NOT EXISTS idx_player_stats_event_id ON player_stats(event_id);
CREATE INDEX IF NOT EXISTS idx_player_stats_stat_type ON player_stats(stat_type);

-- Add a function to automatically update event status when result is added
CREATE OR REPLACE FUNCTION update_event_status_on_result()
RETURNS TRIGGER AS $$
BEGIN
  UPDATE events
  SET status = NEW.status
  WHERE id = NEW.event_id;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_event_status
  AFTER INSERT OR UPDATE ON results
  FOR EACH ROW
  EXECUTE FUNCTION update_event_status_on_result();

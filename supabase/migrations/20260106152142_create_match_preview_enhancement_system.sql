/*
  # Match Preview Enhancement System

  1. New Tables
    - `league_standings`
      - Stores current league table positions for all teams
      - Updated daily via BetsAPI
      - Includes points, goals, form strings

    - `team_injuries`
      - Tracks current injuries and suspensions
      - Updated every 6 hours via BetsAPI
      - Includes player names, injury types, expected return

    - `team_form_detailed`
      - Stores recent match performance data
      - Last 5-10 results with goals scored/conceded
      - Current winning/losing streaks

    - `match_preview_data`
      - Cached preview content for fixtures
      - Includes generated text and image URLs
      - Links to fixtures for scheduled posting

    - `match_preview_images`
      - Stores generated match preview images
      - Team badges in VS format
      - URLs for Facebook posting

  2. Security
    - Enable RLS on all tables
    - Public read access for standings and injuries
    - Admin-only write access
    - Automated systems use service role

  3. Important Notes
    - Integrates with existing BetsAPI infrastructure
    - Supports Supabase Storage for images
    - Scheduled posting at 9am matchday
*/

-- League Standings Table
CREATE TABLE IF NOT EXISTS league_standings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id bigint REFERENCES soccer_teams(id) ON DELETE CASCADE,
  league_name text NOT NULL,
  season text NOT NULL,

  -- Position Data
  position integer NOT NULL,
  played integer DEFAULT 0,
  won integer DEFAULT 0,
  drawn integer DEFAULT 0,
  lost integer DEFAULT 0,

  -- Goals
  goals_for integer DEFAULT 0,
  goals_against integer DEFAULT 0,
  goal_difference integer DEFAULT 0,

  -- Points and Form
  points integer DEFAULT 0,
  form_string text,

  -- Metadata
  last_updated timestamptz DEFAULT now(),
  created_at timestamptz DEFAULT now(),

  UNIQUE(team_id, league_name, season)
);

CREATE INDEX IF NOT EXISTS idx_league_standings_team ON league_standings(team_id);
CREATE INDEX IF NOT EXISTS idx_league_standings_league ON league_standings(league_name, position);
CREATE INDEX IF NOT EXISTS idx_league_standings_updated ON league_standings(last_updated);

-- Team Injuries Table
CREATE TABLE IF NOT EXISTS team_injuries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id bigint REFERENCES soccer_teams(id) ON DELETE CASCADE,

  -- Player Details
  player_name text NOT NULL,
  player_position text,

  -- Injury Details
  injury_type text NOT NULL,
  injury_reason text,
  status text NOT NULL CHECK (status IN ('out', 'doubtful', 'suspended')),

  -- Timeline
  injury_date date,
  expected_return_date date,

  -- Metadata
  last_updated timestamptz DEFAULT now(),
  created_at timestamptz DEFAULT now(),

  UNIQUE(team_id, player_name, injury_type)
);

CREATE INDEX IF NOT EXISTS idx_team_injuries_team ON team_injuries(team_id);
CREATE INDEX IF NOT EXISTS idx_team_injuries_status ON team_injuries(status);
CREATE INDEX IF NOT EXISTS idx_team_injuries_updated ON team_injuries(last_updated);

-- Team Form Detailed Table
CREATE TABLE IF NOT EXISTS team_form_detailed (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id bigint REFERENCES soccer_teams(id) ON DELETE CASCADE,

  -- Recent Results
  last_5_results text,
  last_10_results text,

  -- Streak Information
  current_streak_type text CHECK (current_streak_type IN ('win', 'draw', 'loss', 'unbeaten')),
  current_streak_count integer DEFAULT 0,

  -- Goals Statistics
  goals_scored_last_5 integer DEFAULT 0,
  goals_conceded_last_5 integer DEFAULT 0,
  goals_scored_last_10 integer DEFAULT 0,
  goals_conceded_last_10 integer DEFAULT 0,

  -- Home/Away Form
  home_form_last_5 text,
  away_form_last_5 text,

  -- Metadata
  last_updated timestamptz DEFAULT now(),
  created_at timestamptz DEFAULT now(),

  UNIQUE(team_id)
);

CREATE INDEX IF NOT EXISTS idx_team_form_team ON team_form_detailed(team_id);
CREATE INDEX IF NOT EXISTS idx_team_form_updated ON team_form_detailed(last_updated);

-- Match Preview Data Table
CREATE TABLE IF NOT EXISTS match_preview_data (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  fixture_id bigint REFERENCES soccer_fixtures(id) ON DELETE CASCADE,

  -- Preview Content
  preview_title text NOT NULL,
  preview_content text NOT NULL,
  preview_summary text,

  -- Team Context
  home_position integer,
  away_position integer,
  home_points integer,
  away_points integer,
  home_form text,
  away_form text,

  -- Key Information
  key_injuries_home text[],
  key_injuries_away text[],
  match_importance text,
  betting_insight text,

  -- Image Data
  preview_image_url text,
  image_generated_at timestamptz,

  -- Scheduling
  scheduled_post_time timestamptz,
  posted_at timestamptz,
  facebook_post_id text,

  -- Status
  status text DEFAULT 'draft' CHECK (status IN ('draft', 'scheduled', 'posted', 'failed')),

  -- Metadata
  generated_at timestamptz DEFAULT now(),
  created_at timestamptz DEFAULT now(),

  UNIQUE(fixture_id)
);

CREATE INDEX IF NOT EXISTS idx_match_preview_fixture ON match_preview_data(fixture_id);
CREATE INDEX IF NOT EXISTS idx_match_preview_scheduled ON match_preview_data(scheduled_post_time) WHERE status = 'scheduled';
CREATE INDEX IF NOT EXISTS idx_match_preview_status ON match_preview_data(status);

-- Match Preview Images Storage Metadata
CREATE TABLE IF NOT EXISTS match_preview_images (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  fixture_id bigint REFERENCES soccer_fixtures(id) ON DELETE CASCADE,

  -- Team Information
  home_team_id bigint REFERENCES soccer_teams(id),
  away_team_id bigint REFERENCES soccer_teams(id),
  home_badge_url text,
  away_badge_url text,

  -- Image Details
  image_url text NOT NULL,
  storage_path text NOT NULL,
  image_width integer DEFAULT 1200,
  image_height integer DEFAULT 630,

  -- Content
  match_date text,
  league_name text,
  home_position_text text,
  away_position_text text,

  -- Metadata
  generated_at timestamptz DEFAULT now(),
  created_at timestamptz DEFAULT now(),

  UNIQUE(fixture_id)
);

CREATE INDEX IF NOT EXISTS idx_preview_images_fixture ON match_preview_images(fixture_id);

-- Add badge_url column to soccer_teams if not exists
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'soccer_teams' AND column_name = 'badge_url'
  ) THEN
    ALTER TABLE soccer_teams ADD COLUMN badge_url text;
  END IF;
END $$;

-- Enable Row Level Security
ALTER TABLE league_standings ENABLE ROW LEVEL SECURITY;
ALTER TABLE team_injuries ENABLE ROW LEVEL SECURITY;
ALTER TABLE team_form_detailed ENABLE ROW LEVEL SECURITY;
ALTER TABLE match_preview_data ENABLE ROW LEVEL SECURITY;
ALTER TABLE match_preview_images ENABLE ROW LEVEL SECURITY;

-- RLS Policies

-- league_standings: Public read
CREATE POLICY "Anyone can view league standings"
  ON league_standings FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Admins can manage league standings"
  ON league_standings FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM admin_users
      WHERE admin_users.user_id = auth.uid()
    )
  );

-- team_injuries: Public read
CREATE POLICY "Anyone can view team injuries"
  ON team_injuries FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Admins can manage team injuries"
  ON team_injuries FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM admin_users
      WHERE admin_users.user_id = auth.uid()
    )
  );

-- team_form_detailed: Public read
CREATE POLICY "Anyone can view team form"
  ON team_form_detailed FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Admins can manage team form"
  ON team_form_detailed FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM admin_users
      WHERE admin_users.user_id = auth.uid()
    )
  );

-- match_preview_data: Public read
CREATE POLICY "Anyone can view match previews"
  ON match_preview_data FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Admins can manage match previews"
  ON match_preview_data FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM admin_users
      WHERE admin_users.user_id = auth.uid()
    )
  );

-- match_preview_images: Public read
CREATE POLICY "Anyone can view preview images"
  ON match_preview_images FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Admins can manage preview images"
  ON match_preview_images FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM admin_users
      WHERE admin_users.user_id = auth.uid()
    )
  );

-- Function to get match preview with all context
CREATE OR REPLACE FUNCTION get_match_preview_context(p_fixture_id bigint)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_result jsonb;
  v_fixture record;
  v_home_standing record;
  v_away_standing record;
  v_home_form record;
  v_away_form record;
BEGIN
  SELECT * INTO v_fixture
  FROM soccer_fixtures
  WHERE id = p_fixture_id;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('error', 'Fixture not found');
  END IF;

  SELECT * INTO v_home_standing
  FROM league_standings
  WHERE team_id = v_fixture.home_team_id
    AND league_name = v_fixture.league_name
  ORDER BY last_updated DESC
  LIMIT 1;

  SELECT * INTO v_away_standing
  FROM league_standings
  WHERE team_id = v_fixture.away_team_id
    AND league_name = v_fixture.league_name
  ORDER BY last_updated DESC
  LIMIT 1;

  SELECT * INTO v_home_form
  FROM team_form_detailed
  WHERE team_id = v_fixture.home_team_id;

  SELECT * INTO v_away_form
  FROM team_form_detailed
  WHERE team_id = v_fixture.away_team_id;

  v_result := jsonb_build_object(
    'fixture', row_to_json(v_fixture),
    'home_standing', row_to_json(v_home_standing),
    'away_standing', row_to_json(v_away_standing),
    'home_form', row_to_json(v_home_form),
    'away_form', row_to_json(v_away_form)
  );

  RETURN v_result;
END;
$$;

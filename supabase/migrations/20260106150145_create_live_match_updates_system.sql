/*
  # Live Match Updates System
  
  1. New Table
    - `match_update_posts` - Track which updates have been posted for each match
      - `id` (uuid, primary key)
      - `fixture_id` (bigint, references soccer_fixtures)
      - `update_type` (text: 'kickoff', 'halftime', 'fulltime')
      - `home_score` (integer)
      - `away_score` (integer)
      - `post_id` (uuid, references social_media_posts)
      - `insight_id` (uuid, references news_insights)
      - `posted_at` (timestamp)
      - `created_at` (timestamp)
  
  2. Security
    - Enable RLS
    - Add policies for admin and service role access
*/

-- Create match_update_posts table
CREATE TABLE IF NOT EXISTS match_update_posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  fixture_id bigint NOT NULL,
  update_type text NOT NULL CHECK (update_type IN ('kickoff', 'halftime', 'fulltime')),
  home_score integer,
  away_score integer,
  post_id uuid,
  insight_id uuid,
  posted_at timestamptz DEFAULT now(),
  created_at timestamptz DEFAULT now(),
  UNIQUE(fixture_id, update_type)
);

-- Add indexes for quick lookups
CREATE INDEX IF NOT EXISTS idx_match_updates_fixture ON match_update_posts(fixture_id);
CREATE INDEX IF NOT EXISTS idx_match_updates_type ON match_update_posts(fixture_id, update_type);
CREATE INDEX IF NOT EXISTS idx_match_updates_posted ON match_update_posts(posted_at);

-- Enable RLS
ALTER TABLE match_update_posts ENABLE ROW LEVEL SECURITY;

-- Allow service role full access
CREATE POLICY "Service role can manage match updates"
  ON match_update_posts
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Allow admins to manage
CREATE POLICY "Admins can manage match updates"
  ON match_update_posts
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM admin_users
      WHERE admin_users.user_id = auth.uid()
    )
  );

-- Allow public read access
CREATE POLICY "Public can view match updates"
  ON match_update_posts
  FOR SELECT
  TO public
  USING (true);

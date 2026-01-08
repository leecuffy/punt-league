/*
  # Create Multi-Sport Image Library & Content Priority System

  1. New Tables
    - `sport_images`: Centralized image library for all sports
    - `content_priority_config`: Dynamic priority weights for each sport
    - `daily_content_calendar`: Planned content schedule
    - `posting_performance_metrics`: Track engagement by sport and time

  2. Image Management
    - Store URLs for team badges, player photos, action shots, generic images
    - Support multiple image types per sport
    - Fallback images for each sport category
    - Validation for image requirements

  3. Priority System
    - Sport-specific base weights
    - Season boost multipliers
    - Event importance factors
    - Engagement-based adjustments

  4. Scheduling
    - Time slot management
    - Content calendar planning
    - Performance optimization

  5. Security
    - RLS policies for admin-only write access
    - Public read access for published content
*/

-- Create sport images library
CREATE TABLE IF NOT EXISTS sport_images (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

  -- Image Classification
  sport_type text NOT NULL CHECK (sport_type IN ('football', 'horse_racing', 'darts', 'rugby', 'boxing', 'ufc', 'cricket', 'generic')),
  category text NOT NULL CHECK (category IN ('team_badge', 'player_photo', 'athlete_photo', 'action_shot', 'stadium', 'equipment', 'logo', 'vs_graphic', 'generic')),

  -- Image Details
  url text NOT NULL,
  alt_text text NOT NULL,
  width integer,
  height integer,

  -- Metadata
  subjects text[], -- Teams, players, or keywords associated
  keywords text[], -- Searchable keywords
  is_default boolean DEFAULT false, -- Default fallback for this sport/category

  -- Source & Rights
  source text DEFAULT 'pexels', -- pexels, api, uploaded, generated
  license_type text DEFAULT 'free',
  attribution text,

  -- Usage Tracking
  usage_count integer DEFAULT 0,
  last_used_at timestamptz,

  -- Status
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE INDEX idx_sport_images_sport_category ON sport_images(sport_type, category) WHERE is_active = true;
CREATE INDEX idx_sport_images_default ON sport_images(sport_type, category, is_default) WHERE is_default = true;
CREATE INDEX idx_sport_images_subjects ON sport_images USING gin(subjects);

-- Create content priority configuration
CREATE TABLE IF NOT EXISTS content_priority_config (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sport_type text NOT NULL UNIQUE CHECK (sport_type IN ('football', 'horse_racing', 'darts', 'rugby', 'boxing', 'ufc', 'cricket')),

  -- Priority Weights (0-100)
  base_weight integer DEFAULT 50 CHECK (base_weight >= 0 AND base_weight <= 100),

  -- Seasonal Adjustments
  season_active boolean DEFAULT true,
  season_boost_multiplier decimal(3,2) DEFAULT 1.0 CHECK (season_boost_multiplier >= 0 AND season_boost_multiplier <= 3.0),
  season_start_month integer CHECK (season_start_month >= 1 AND season_start_month <= 12),
  season_end_month integer CHECK (season_end_month >= 1 AND season_end_month <= 12),

  -- Event Importance Multipliers
  major_event_multiplier decimal(3,2) DEFAULT 2.0,
  regular_event_multiplier decimal(3,2) DEFAULT 1.0,

  -- Target Posts Per Day
  min_posts_per_day integer DEFAULT 1,
  max_posts_per_day integer DEFAULT 5,
  target_percentage integer CHECK (target_percentage >= 0 AND target_percentage <= 100),

  -- Performance Metrics
  avg_engagement_score decimal(5,2) DEFAULT 0,
  recent_post_count integer DEFAULT 0,

  -- Metadata
  last_adjusted_at timestamptz DEFAULT now(),
  notes text,
  updated_at timestamptz DEFAULT now()
);

CREATE INDEX idx_priority_config_sport ON content_priority_config(sport_type);

-- Create daily content calendar
CREATE TABLE IF NOT EXISTS daily_content_calendar (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

  -- Schedule Details
  scheduled_date date NOT NULL,
  time_slot time NOT NULL,
  scheduled_datetime timestamptz NOT NULL,

  -- Content Details
  sport_type text NOT NULL CHECK (sport_type IN ('football', 'horse_racing', 'darts', 'rugby', 'boxing', 'ufc', 'cricket', 'multi_sport')),
  content_type text NOT NULL CHECK (content_type IN ('match_preview', 'race_preview', 'fight_preview', 'accumulator', 'results', 'analysis', 'feature', 'tips', 'community', 'generic')),

  -- Associated Data
  event_id text,
  post_id uuid,
  image_url text,

  -- Priority & Status
  priority_score integer DEFAULT 50,
  status text DEFAULT 'planned' CHECK (status IN ('planned', 'generating', 'queued', 'published', 'failed', 'skipped')),

  -- Tracking
  generated_at timestamptz,
  published_at timestamptz,
  failure_reason text,

  -- Metadata
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),

  UNIQUE(scheduled_datetime, sport_type)
);

CREATE INDEX idx_calendar_date_status ON daily_content_calendar(scheduled_date, status);
CREATE INDEX idx_calendar_datetime ON daily_content_calendar(scheduled_datetime) WHERE status IN ('planned', 'generating', 'queued');
CREATE INDEX idx_calendar_sport_date ON daily_content_calendar(sport_type, scheduled_date);

-- Create posting performance metrics
CREATE TABLE IF NOT EXISTS posting_performance_metrics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

  -- Time Period
  metric_date date NOT NULL,
  time_slot time NOT NULL,
  hour_of_day integer CHECK (hour_of_day >= 0 AND hour_of_day <= 23),
  day_of_week integer CHECK (day_of_week >= 0 AND day_of_week <= 6),

  -- Sport & Content
  sport_type text NOT NULL CHECK (sport_type IN ('football', 'horse_racing', 'darts', 'rugby', 'boxing', 'ufc', 'cricket', 'multi_sport')),
  content_type text CHECK (content_type IN ('match_preview', 'race_preview', 'fight_preview', 'accumulator', 'results', 'analysis', 'feature', 'tips', 'community', 'generic')),

  -- Performance Data
  posts_count integer DEFAULT 0,
  total_engagement integer DEFAULT 0,
  avg_engagement decimal(8,2) DEFAULT 0,
  with_image_count integer DEFAULT 0,
  without_image_count integer DEFAULT 0,

  -- Engagement Breakdown
  total_likes integer DEFAULT 0,
  total_shares integer DEFAULT 0,
  total_comments integer DEFAULT 0,
  total_clicks integer DEFAULT 0,

  -- Computed Scores
  engagement_score decimal(8,2) DEFAULT 0,
  optimal_time boolean DEFAULT false,

  -- Metadata
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),

  UNIQUE(metric_date, time_slot, sport_type, content_type)
);

CREATE INDEX idx_performance_sport_date ON posting_performance_metrics(sport_type, metric_date);
CREATE INDEX idx_performance_optimal ON posting_performance_metrics(hour_of_day, day_of_week, engagement_score DESC) WHERE optimal_time = true;
CREATE INDEX idx_performance_recent ON posting_performance_metrics(metric_date DESC, engagement_score DESC);

-- RLS Policies
ALTER TABLE sport_images ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public can view active sport images"
  ON sport_images FOR SELECT
  TO public
  USING (is_active = true);

CREATE POLICY "Authenticated users can view all sport images"
  ON sport_images FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Service role can manage sport images"
  ON sport_images FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

ALTER TABLE content_priority_config ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public can view priority config"
  ON content_priority_config FOR SELECT
  TO public
  USING (true);

CREATE POLICY "Service role can manage priority config"
  ON content_priority_config FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

ALTER TABLE daily_content_calendar ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can view content calendar"
  ON daily_content_calendar FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Service role can manage content calendar"
  ON daily_content_calendar FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

ALTER TABLE posting_performance_metrics ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Authenticated users can view performance metrics"
  ON posting_performance_metrics FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Service role can manage performance metrics"
  ON posting_performance_metrics FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- Function to update sport image usage
CREATE OR REPLACE FUNCTION update_sport_image_usage()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  UPDATE sport_images
  SET
    usage_count = usage_count + 1,
    last_used_at = now()
  WHERE url = NEW.image_url;

  RETURN NEW;
END;
$$;

CREATE TRIGGER track_image_usage
  AFTER INSERT OR UPDATE OF status ON daily_content_calendar
  FOR EACH ROW
  WHEN (NEW.status = 'published' AND NEW.image_url IS NOT NULL)
  EXECUTE FUNCTION update_sport_image_usage();

-- Function to calculate priority score
CREATE OR REPLACE FUNCTION calculate_content_priority(
  p_sport_type text,
  p_event_importance text DEFAULT 'regular',
  p_hours_until_event integer DEFAULT 24
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_base_weight integer;
  v_season_boost decimal;
  v_event_multiplier decimal;
  v_time_bonus integer := 0;
  v_final_score integer;
BEGIN
  SELECT
    base_weight,
    CASE
      WHEN season_active THEN season_boost_multiplier
      ELSE 1.0
    END,
    CASE
      WHEN p_event_importance = 'major' THEN major_event_multiplier
      ELSE regular_event_multiplier
    END
  INTO v_base_weight, v_season_boost, v_event_multiplier
  FROM content_priority_config
  WHERE sport_type = p_sport_type;

  IF v_base_weight IS NULL THEN
    v_base_weight := 50;
    v_season_boost := 1.0;
    v_event_multiplier := 1.0;
  END IF;

  IF p_hours_until_event <= 1 THEN
    v_time_bonus := 30;
  ELSIF p_hours_until_event <= 3 THEN
    v_time_bonus := 20;
  ELSIF p_hours_until_event <= 6 THEN
    v_time_bonus := 10;
  END IF;

  v_final_score := (v_base_weight * v_season_boost * v_event_multiplier + v_time_bonus)::integer;

  IF v_final_score > 100 THEN
    v_final_score := 100;
  END IF;

  RETURN v_final_score;
END;
$$;

-- Function to get default image
CREATE OR REPLACE FUNCTION get_default_sport_image(
  p_sport_type text,
  p_category text DEFAULT 'action_shot'
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_image_url text;
BEGIN
  SELECT url INTO v_image_url
  FROM sport_images
  WHERE sport_type = p_sport_type
    AND category = p_category
    AND is_default = true
    AND is_active = true
  LIMIT 1;

  IF v_image_url IS NULL THEN
    SELECT url INTO v_image_url
    FROM sport_images
    WHERE sport_type = p_sport_type
      AND category = p_category
      AND is_active = true
    ORDER BY usage_count ASC
    LIMIT 1;
  END IF;

  IF v_image_url IS NULL THEN
    SELECT url INTO v_image_url
    FROM sport_images
    WHERE sport_type = p_sport_type
      AND is_active = true
    ORDER BY is_default DESC, usage_count ASC
    LIMIT 1;
  END IF;

  IF v_image_url IS NULL THEN
    SELECT url INTO v_image_url
    FROM sport_images
    WHERE sport_type = 'generic'
      AND is_default = true
      AND is_active = true
    LIMIT 1;
  END IF;

  RETURN v_image_url;
END;
$$;

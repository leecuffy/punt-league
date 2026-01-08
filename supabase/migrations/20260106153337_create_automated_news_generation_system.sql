/*
  # Automated Sports News Generation System

  1. New Tables
    - `external_news_sources`
      - Tracks external news articles fetched from APIs
      - Stores original headlines, URLs, publication info
      - Used as source material for content generation

    - `generated_articles`
      - Stores AI-generated or templated article content
      - Links to source news articles
      - Includes scheduling and posting status

    - `article_images`
      - Caches images from Pexels/Unsplash
      - Links images to articles
      - Tracks image usage and attribution

    - `daily_content_schedule`
      - Manages daily content posting schedule
      - Ensures minimum 6 articles per day
      - Distributes posts throughout the day

  2. Security
    - Enable RLS on all tables
    - Public read access for published articles
    - Admin-only write access
    - Service role for automated generation

  3. Important Notes
    - Integrates with News API for sports news
    - Uses Pexels API for images
    - Automated generation at 7am daily
    - Scheduled posting from 8am-10pm
*/

-- External News Sources Table
CREATE TABLE IF NOT EXISTS external_news_sources (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  
  -- Source Information
  source_api text NOT NULL CHECK (source_api IN ('newsapi', 'sportsapi', 'manual')),
  source_name text NOT NULL,
  source_url text,
  
  -- Article Details
  headline text NOT NULL,
  description text,
  content_snippet text,
  article_url text NOT NULL UNIQUE,
  
  -- Categorization
  sport_type text, -- football, racing, boxing, etc.
  tags text[],
  relevance_score integer DEFAULT 0,
  
  -- Metadata
  published_at timestamptz,
  fetched_at timestamptz DEFAULT now(),
  used_for_generation boolean DEFAULT false,
  created_at timestamptz DEFAULT now(),
  
  -- Image
  source_image_url text
);

CREATE INDEX IF NOT EXISTS idx_external_news_fetched ON external_news_sources(fetched_at DESC);
CREATE INDEX IF NOT EXISTS idx_external_news_sport ON external_news_sources(sport_type);
CREATE INDEX IF NOT EXISTS idx_external_news_used ON external_news_sources(used_for_generation);
CREATE INDEX IF NOT EXISTS idx_external_news_relevance ON external_news_sources(relevance_score DESC);

-- Generated Articles Table
CREATE TABLE IF NOT EXISTS generated_articles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  
  -- Source Tracking
  source_news_id uuid REFERENCES external_news_sources(id) ON DELETE SET NULL,
  
  -- Article Content
  title text NOT NULL,
  subtitle text,
  content text NOT NULL,
  summary text,
  
  -- Categorization
  sport_type text NOT NULL,
  tags text[],
  category text DEFAULT 'news' CHECK (category IN ('news', 'analysis', 'preview', 'review', 'tips')),
  
  -- Image
  featured_image_url text,
  image_attribution text,
  
  -- Scheduling
  scheduled_post_time timestamptz,
  posted_at timestamptz,
  
  -- Status
  status text DEFAULT 'draft' CHECK (status IN ('draft', 'scheduled', 'posted', 'failed')),
  
  -- Social Media
  facebook_post_id text,
  twitter_post_id text,
  
  -- Engagement
  engagement_score integer DEFAULT 0,
  
  -- Metadata
  generated_by text DEFAULT 'system',
  generated_at timestamptz DEFAULT now(),
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_generated_articles_status ON generated_articles(status);
CREATE INDEX IF NOT EXISTS idx_generated_articles_scheduled ON generated_articles(scheduled_post_time) WHERE status = 'scheduled';
CREATE INDEX IF NOT EXISTS idx_generated_articles_sport ON generated_articles(sport_type);
CREATE INDEX IF NOT EXISTS idx_generated_articles_posted ON generated_articles(posted_at DESC);

-- Article Images Table
CREATE TABLE IF NOT EXISTS article_images (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  
  -- Image Details
  image_url text NOT NULL,
  thumbnail_url text,
  source_api text NOT NULL CHECK (source_api IN ('pexels', 'unsplash', 'manual')),
  
  -- Search Context
  search_query text NOT NULL,
  sport_type text,
  
  -- Attribution
  photographer_name text,
  photographer_url text,
  source_url text,
  
  -- Metadata
  width integer,
  height integer,
  orientation text CHECK (orientation IN ('landscape', 'portrait', 'square')),
  
  -- Usage Tracking
  usage_count integer DEFAULT 0,
  last_used_at timestamptz,
  
  -- Created
  fetched_at timestamptz DEFAULT now(),
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_article_images_sport ON article_images(sport_type);
CREATE INDEX IF NOT EXISTS idx_article_images_query ON article_images(search_query);
CREATE INDEX IF NOT EXISTS idx_article_images_usage ON article_images(usage_count);

-- Daily Content Schedule Table
CREATE TABLE IF NOT EXISTS daily_content_schedule (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  
  -- Date
  schedule_date date NOT NULL,
  
  -- Time Slots (posts distributed throughout day)
  slot_time time NOT NULL,
  article_id uuid REFERENCES generated_articles(id) ON DELETE SET NULL,
  
  -- Status
  status text DEFAULT 'available' CHECK (status IN ('available', 'assigned', 'posted')),
  
  -- Metadata
  created_at timestamptz DEFAULT now(),
  
  UNIQUE(schedule_date, slot_time)
);

CREATE INDEX IF NOT EXISTS idx_daily_schedule_date ON daily_content_schedule(schedule_date);
CREATE INDEX IF NOT EXISTS idx_daily_schedule_status ON daily_content_schedule(status);
CREATE INDEX IF NOT EXISTS idx_daily_schedule_slot ON daily_content_schedule(schedule_date, slot_time);

-- Enable Row Level Security
ALTER TABLE external_news_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE generated_articles ENABLE ROW LEVEL SECURITY;
ALTER TABLE article_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE daily_content_schedule ENABLE ROW LEVEL SECURITY;

-- RLS Policies

-- external_news_sources: Admin only
CREATE POLICY "Admins can manage news sources"
  ON external_news_sources FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM admin_users
      WHERE admin_users.user_id = auth.uid()
    )
  );

-- generated_articles: Public read of posted, admin write
CREATE POLICY "Anyone can view posted articles"
  ON generated_articles FOR SELECT
  TO authenticated
  USING (status = 'posted');

CREATE POLICY "Admins can manage articles"
  ON generated_articles FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM admin_users
      WHERE admin_users.user_id = auth.uid()
    )
  );

-- article_images: Public read, admin write
CREATE POLICY "Anyone can view images"
  ON article_images FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Admins can manage images"
  ON article_images FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM admin_users
      WHERE admin_users.user_id = auth.uid()
    )
  );

-- daily_content_schedule: Admin only
CREATE POLICY "Admins can manage content schedule"
  ON daily_content_schedule FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM admin_users
      WHERE admin_users.user_id = auth.uid()
    )
  );

-- Function to initialize daily schedule slots
CREATE OR REPLACE FUNCTION initialize_daily_schedule(p_date date)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_slot_times time[] := ARRAY['08:00', '10:30', '13:00', '15:30', '18:00', '20:30'];
  v_slot time;
BEGIN
  FOREACH v_slot IN ARRAY v_slot_times
  LOOP
    INSERT INTO daily_content_schedule (schedule_date, slot_time, status)
    VALUES (p_date, v_slot, 'available')
    ON CONFLICT (schedule_date, slot_time) DO NOTHING;
  END LOOP;
END;
$$;

-- Function to get next available slot for a date
CREATE OR REPLACE FUNCTION get_next_available_slot(p_date date)
RETURNS time
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_slot time;
BEGIN
  SELECT slot_time INTO v_slot
  FROM daily_content_schedule
  WHERE schedule_date = p_date
    AND status = 'available'
  ORDER BY slot_time
  LIMIT 1;
  
  RETURN v_slot;
END;
$$;

-- Function to assign article to schedule slot
CREATE OR REPLACE FUNCTION assign_article_to_slot(
  p_article_id uuid,
  p_date date,
  p_time time DEFAULT NULL
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_slot_time time;
  v_scheduled_time timestamptz;
BEGIN
  -- Get slot time (provided or next available)
  IF p_time IS NULL THEN
    v_slot_time := get_next_available_slot(p_date);
    IF v_slot_time IS NULL THEN
      RETURN false;
    END IF;
  ELSE
    v_slot_time := p_time;
  END IF;
  
  -- Update schedule
  UPDATE daily_content_schedule
  SET article_id = p_article_id,
      status = 'assigned'
  WHERE schedule_date = p_date
    AND slot_time = v_slot_time
    AND status = 'available';
  
  IF NOT FOUND THEN
    RETURN false;
  END IF;
  
  -- Update article with scheduled time
  v_scheduled_time := (p_date || ' ' || v_slot_time::text)::timestamptz;
  
  UPDATE generated_articles
  SET scheduled_post_time = v_scheduled_time,
      status = 'scheduled'
  WHERE id = p_article_id;
  
  RETURN true;
END;
$$;

-- Function to get daily content stats
CREATE OR REPLACE FUNCTION get_daily_content_stats(p_date date DEFAULT CURRENT_DATE)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_result jsonb;
  v_total_slots integer;
  v_assigned_slots integer;
  v_posted_slots integer;
  v_available_slots integer;
BEGIN
  SELECT COUNT(*) INTO v_total_slots
  FROM daily_content_schedule
  WHERE schedule_date = p_date;
  
  SELECT COUNT(*) INTO v_assigned_slots
  FROM daily_content_schedule
  WHERE schedule_date = p_date
    AND status = 'assigned';
  
  SELECT COUNT(*) INTO v_posted_slots
  FROM daily_content_schedule
  WHERE schedule_date = p_date
    AND status = 'posted';
  
  SELECT COUNT(*) INTO v_available_slots
  FROM daily_content_schedule
  WHERE schedule_date = p_date
    AND status = 'available';
  
  v_result := jsonb_build_object(
    'date', p_date,
    'total_slots', v_total_slots,
    'assigned', v_assigned_slots,
    'posted', v_posted_slots,
    'available', v_available_slots
  );
  
  RETURN v_result;
END;
$$;

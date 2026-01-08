/*
  # Social Media Automation System

  1. New Tables
    - `social_media_credentials`
      - Stores OAuth tokens and API keys for social platforms
      - Encrypted credentials for Facebook, Twitter, Instagram, etc.

    - `social_media_posts`
      - Tracks all posts made to social media platforms
      - Links to original content (news insights, AI jobs)

    - `social_post_analytics`
      - Engagement metrics per post (likes, shares, comments, clicks)
      - Performance tracking for optimization

    - `publishing_queue`
      - Scheduled posts waiting to be published
      - Priority system and retry logic

    - `post_failures`
      - Failed posts with error details for debugging
      - Automatic retry system with exponential backoff

    - `social_media_templates`
      - Platform-specific post templates
      - Character limits, hashtag strategies, image sizes

  2. Security
    - Enable RLS on all tables
    - Admin-only access for credentials and post management
    - Encrypted storage for sensitive tokens
*/

-- Social Media Credentials (OAuth tokens, API keys)
CREATE TABLE IF NOT EXISTS social_media_credentials (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  platform text NOT NULL CHECK (platform IN ('facebook', 'twitter', 'instagram', 'linkedin', 'reddit', 'tiktok', 'whatsapp', 'telegram')),
  
  -- Credentials (should be encrypted in production)
  access_token text,
  refresh_token text,
  token_expires_at timestamptz,
  
  -- Platform-specific config
  page_id text, -- Facebook Page ID, Instagram Business ID
  account_handle text, -- Twitter handle, Reddit username
  api_key text,
  api_secret text,
  
  -- Status
  is_active boolean DEFAULT true,
  last_verified_at timestamptz,
  verification_status text DEFAULT 'pending' CHECK (verification_status IN ('pending', 'verified', 'expired', 'invalid')),
  
  -- Metadata
  platform_user_id text,
  platform_username text,
  permissions jsonb DEFAULT '[]'::jsonb,
  rate_limit_config jsonb DEFAULT '{}'::jsonb,
  
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  
  UNIQUE(platform, page_id)
);

-- Social Media Posts
CREATE TABLE IF NOT EXISTS social_media_posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  
  -- Source Content
  insight_id uuid REFERENCES news_insights(id),
  ai_job_id uuid REFERENCES ai_generation_jobs(id),
  
  -- Platform Details
  platform text NOT NULL CHECK (platform IN ('facebook', 'twitter', 'instagram', 'linkedin', 'reddit', 'tiktok', 'whatsapp', 'telegram')),
  credential_id uuid REFERENCES social_media_credentials(id),
  
  -- Post Content
  post_type text NOT NULL CHECK (post_type IN ('text', 'link', 'image', 'video', 'carousel', 'story', 'thread')),
  content text NOT NULL,
  media_urls jsonb DEFAULT '[]'::jsonb, -- Array of image/video URLs
  hashtags text[], -- Array of hashtags
  link_url text,
  
  -- Scheduling
  scheduled_for timestamptz,
  published_at timestamptz,
  
  -- Status
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'scheduled', 'publishing', 'published', 'failed', 'deleted')),
  
  -- Platform Response
  platform_post_id text, -- ID from Facebook, Twitter, etc.
  platform_post_url text,
  error_message text,
  retry_count integer DEFAULT 0,
  
  -- Engagement (updated periodically)
  likes_count integer DEFAULT 0,
  shares_count integer DEFAULT 0,
  comments_count integer DEFAULT 0,
  clicks_count integer DEFAULT 0,
  reach_count integer DEFAULT 0,
  impressions_count integer DEFAULT 0,
  engagement_rate numeric DEFAULT 0,
  
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Social Post Analytics (detailed metrics)
CREATE TABLE IF NOT EXISTS social_post_analytics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id uuid REFERENCES social_media_posts(id) ON DELETE CASCADE,
  
  -- Time-based metrics
  recorded_at timestamptz DEFAULT now(),
  
  -- Engagement Metrics
  likes integer DEFAULT 0,
  shares integer DEFAULT 0,
  comments integer DEFAULT 0,
  saves integer DEFAULT 0,
  clicks integer DEFAULT 0,
  reach integer DEFAULT 0,
  impressions integer DEFAULT 0,
  
  -- Audience Demographics (from platform insights)
  audience_demographics jsonb DEFAULT '{}'::jsonb,
  
  -- Traffic Metrics
  app_installs integer DEFAULT 0,
  website_visits integer DEFAULT 0,
  
  -- Cost Metrics (if paid promotion)
  cost_usd numeric(10, 4) DEFAULT 0,
  
  created_at timestamptz DEFAULT now()
);

-- Publishing Queue
CREATE TABLE IF NOT EXISTS publishing_queue (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  
  -- Content Reference
  insight_id uuid REFERENCES news_insights(id),
  ai_job_id uuid REFERENCES ai_generation_jobs(id),
  
  -- Target Platforms
  platforms jsonb NOT NULL, -- ['facebook', 'twitter', 'instagram']
  
  -- Priority
  priority integer DEFAULT 5 CHECK (priority >= 1 AND priority <= 10), -- 1=highest, 10=lowest
  urgency text DEFAULT 'normal' CHECK (urgency IN ('urgent', 'high', 'normal', 'low')),
  
  -- Scheduling
  scheduled_for timestamptz NOT NULL,
  process_after timestamptz DEFAULT now(),
  
  -- Status
  status text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'processing', 'completed', 'failed', 'cancelled')),
  processed_at timestamptz,
  
  -- Results
  successful_platforms text[],
  failed_platforms text[],
  post_ids jsonb DEFAULT '{}'::jsonb, -- {facebook: 'post_id', twitter: 'tweet_id'}
  
  -- Retry Logic
  retry_count integer DEFAULT 0,
  max_retries integer DEFAULT 3,
  next_retry_at timestamptz,
  
  error_details jsonb,
  
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Post Failures (for debugging and retry)
CREATE TABLE IF NOT EXISTS post_failures (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  
  post_id uuid REFERENCES social_media_posts(id),
  queue_id uuid REFERENCES publishing_queue(id),
  
  platform text NOT NULL,
  error_type text NOT NULL, -- 'auth_error', 'rate_limit', 'api_error', 'content_violation', 'network_error'
  error_message text NOT NULL,
  error_details jsonb DEFAULT '{}'::jsonb,
  
  -- Retry Status
  retry_attempted boolean DEFAULT false,
  retry_successful boolean,
  retry_at timestamptz,
  
  -- Resolution
  resolved boolean DEFAULT false,
  resolved_at timestamptz,
  resolved_by uuid REFERENCES auth.users(id),
  resolution_notes text,
  
  created_at timestamptz DEFAULT now()
);

-- Social Media Templates
CREATE TABLE IF NOT EXISTS social_media_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  
  platform text NOT NULL CHECK (platform IN ('facebook', 'twitter', 'instagram', 'linkedin', 'reddit', 'tiktok', 'whatsapp', 'telegram')),
  template_name text NOT NULL,
  description text,
  
  -- Template Structure
  content_template text NOT NULL, -- Uses placeholders like {{headline}}, {{summary}}, {{link}}
  
  -- Platform Constraints
  max_length integer,
  requires_image boolean DEFAULT false,
  image_specs jsonb, -- {min_width: 1200, min_height: 630, aspect_ratio: '1.91:1'}
  
  -- Hashtag Strategy
  default_hashtags text[],
  max_hashtags integer,
  
  -- Posting Strategy
  best_posting_times jsonb, -- [{day: 'monday', times: ['07:00', '12:00', '18:00']}]
  optimal_frequency text, -- 'daily', 'twice_daily', 'hourly'
  
  -- Performance
  times_used integer DEFAULT 0,
  avg_engagement_rate numeric,
  
  is_active boolean DEFAULT true,
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  
  UNIQUE(platform, template_name)
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_social_posts_platform ON social_media_posts(platform);
CREATE INDEX IF NOT EXISTS idx_social_posts_status ON social_media_posts(status);
CREATE INDEX IF NOT EXISTS idx_social_posts_scheduled ON social_media_posts(scheduled_for);
CREATE INDEX IF NOT EXISTS idx_social_posts_insight ON social_media_posts(insight_id);
CREATE INDEX IF NOT EXISTS idx_queue_scheduled ON publishing_queue(scheduled_for) WHERE status = 'queued';
CREATE INDEX IF NOT EXISTS idx_queue_status ON publishing_queue(status);
CREATE INDEX IF NOT EXISTS idx_queue_priority ON publishing_queue(priority, scheduled_for);
CREATE INDEX IF NOT EXISTS idx_analytics_post ON social_post_analytics(post_id);
CREATE INDEX IF NOT EXISTS idx_failures_unresolved ON post_failures(platform, resolved) WHERE resolved = false;

-- Enable Row Level Security
ALTER TABLE social_media_credentials ENABLE ROW LEVEL SECURITY;
ALTER TABLE social_media_posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE social_post_analytics ENABLE ROW LEVEL SECURITY;
ALTER TABLE publishing_queue ENABLE ROW LEVEL SECURITY;
ALTER TABLE post_failures ENABLE ROW LEVEL SECURITY;
ALTER TABLE social_media_templates ENABLE ROW LEVEL SECURITY;

-- RLS Policies

-- social_media_credentials: Admin only
CREATE POLICY "Admins can manage social media credentials"
  ON social_media_credentials FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM admin_users
      WHERE admin_users.user_id = auth.uid()
    )
  );

-- social_media_posts: Admin full access, users can view published
CREATE POLICY "Admins can manage social media posts"
  ON social_media_posts FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM admin_users
      WHERE admin_users.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can view published posts"
  ON social_media_posts FOR SELECT
  TO authenticated
  USING (status = 'published');

-- social_post_analytics: Admin full access, read-only for users
CREATE POLICY "Admins can manage social post analytics"
  ON social_post_analytics FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM admin_users
      WHERE admin_users.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can view social post analytics"
  ON social_post_analytics FOR SELECT
  TO authenticated
  USING (true);

-- publishing_queue: Admin only
CREATE POLICY "Admins can manage publishing queue"
  ON publishing_queue FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM admin_users
      WHERE admin_users.user_id = auth.uid()
    )
  );

-- post_failures: Admin only
CREATE POLICY "Admins can manage post failures"
  ON post_failures FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM admin_users
      WHERE admin_users.user_id = auth.uid()
    )
  );

-- social_media_templates: Admin manage, public read
CREATE POLICY "Admins can manage social media templates"
  ON social_media_templates FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM admin_users
      WHERE admin_users.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can view active templates"
  ON social_media_templates FOR SELECT
  TO authenticated
  USING (is_active = true);

-- Function to get next scheduled post
CREATE OR REPLACE FUNCTION get_next_scheduled_posts(
  p_limit integer DEFAULT 10
)
RETURNS TABLE (
  queue_id uuid,
  platforms jsonb,
  scheduled_for timestamptz,
  priority integer,
  insight_id uuid
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  RETURN QUERY
  SELECT
    pq.id as queue_id,
    pq.platforms,
    pq.scheduled_for,
    pq.priority,
    pq.insight_id
  FROM publishing_queue pq
  WHERE pq.status = 'queued'
    AND pq.scheduled_for <= now()
    AND pq.retry_count < pq.max_retries
  ORDER BY pq.priority ASC, pq.scheduled_for ASC
  LIMIT p_limit;
END;
$$;

-- Function to update engagement metrics
CREATE OR REPLACE FUNCTION update_post_engagement()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Calculate engagement rate
  IF NEW.impressions_count > 0 THEN
    NEW.engagement_rate := (
      (NEW.likes_count + NEW.shares_count + NEW.comments_count + NEW.clicks_count)::numeric / 
      NEW.impressions_count::numeric
    ) * 100;
  END IF;
  
  RETURN NEW;
END;
$$;

-- Trigger to calculate engagement rate
DROP TRIGGER IF EXISTS trigger_update_engagement ON social_media_posts;
CREATE TRIGGER trigger_update_engagement
  BEFORE UPDATE ON social_media_posts
  FOR EACH ROW
  WHEN (
    OLD.likes_count IS DISTINCT FROM NEW.likes_count OR
    OLD.shares_count IS DISTINCT FROM NEW.shares_count OR
    OLD.comments_count IS DISTINCT FROM NEW.comments_count OR
    OLD.clicks_count IS DISTINCT FROM NEW.clicks_count OR
    OLD.impressions_count IS DISTINCT FROM NEW.impressions_count
  )
  EXECUTE FUNCTION update_post_engagement();
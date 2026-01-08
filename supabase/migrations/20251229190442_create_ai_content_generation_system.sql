/*
  # AI Content Generation System

  1. New Tables
    - `ai_generation_jobs`
      - Tracks all AI content generation requests
      - Includes status, model used, costs, and performance metrics

    - `ai_article_templates`
      - Sport-specific templates for AI article generation
      - Contains prompts, structure, and tone guidelines

    - `ai_generation_costs`
      - Daily/monthly cost tracking per model
      - Budget management and alerts

    - `article_content_sources`
      - Links AI articles to source news articles
      - Attribution and audit trail

    - `ai_prompt_versions`
      - Version control for AI prompts
      - A/B testing and optimization tracking

  2. Changes to Existing Tables
    - Extend `news_insights` with AI-specific fields
    - Add generation metadata and quality scores

  3. Security
    - Enable RLS on all tables
    - Admin-only access for generation controls
    - Public read for published articles
*/

-- AI Generation Jobs tracking
CREATE TABLE IF NOT EXISTS ai_generation_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  job_type text NOT NULL CHECK (job_type IN ('article', 'quick_bite', 'thread', 'caption', 'headline')),
  sport_type text NOT NULL,
  trigger_source text, -- 'scheduled', 'manual', 'trending', 'user_request'
  source_articles jsonb DEFAULT '[]'::jsonb, -- Array of news_article IDs that inspired this

  -- AI Configuration
  ai_provider text NOT NULL CHECK (ai_provider IN ('openai', 'anthropic', 'gemini')),
  ai_model text NOT NULL,
  prompt_version_id uuid,
  temperature numeric DEFAULT 0.7,
  max_tokens integer DEFAULT 1000,

  -- Status
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'completed', 'failed', 'cancelled')),
  started_at timestamptz,
  completed_at timestamptz,
  error_message text,

  -- Generated Content
  generated_content jsonb, -- Stores the raw AI output
  quality_score numeric CHECK (quality_score >= 0 AND quality_score <= 10),
  needs_review boolean DEFAULT true,
  reviewed_by uuid REFERENCES auth.users(id),
  reviewed_at timestamptz,

  -- Performance Metrics
  generation_time_ms integer,
  tokens_used integer,
  cost_usd numeric(10, 6),

  -- Published Article Reference
  published_insight_id uuid REFERENCES news_insights(id),

  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Article Templates by Sport
CREATE TABLE IF NOT EXISTS ai_article_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sport_type text NOT NULL,
  template_name text NOT NULL,
  description text,

  -- Template Structure
  article_structure jsonb NOT NULL, -- {sections: ['intro', 'analysis', 'betting_angle', 'tip', 'conclusion']}
  system_prompt text NOT NULL,
  user_prompt_template text NOT NULL, -- Uses placeholders like {{sport}}, {{team}}, {{odds}}

  -- Tone and Style
  tone text DEFAULT 'casual_british', -- 'casual_british', 'professional', 'humorous', 'analytical'
  target_word_count integer DEFAULT 400,
  include_betting_terms boolean DEFAULT true,
  include_stats boolean DEFAULT true,

  -- Usage Tracking
  times_used integer DEFAULT 0,
  avg_quality_score numeric,
  avg_engagement_rate numeric,

  is_active boolean DEFAULT true,
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),

  UNIQUE(sport_type, template_name)
);

-- AI Prompt Version Control
CREATE TABLE IF NOT EXISTS ai_prompt_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  template_id uuid REFERENCES ai_article_templates(id) ON DELETE CASCADE,
  version_number integer NOT NULL,

  system_prompt text NOT NULL,
  user_prompt_template text NOT NULL,

  -- A/B Testing
  test_group text, -- 'A', 'B', 'C' for split testing
  is_active boolean DEFAULT false,

  -- Performance
  articles_generated integer DEFAULT 0,
  avg_quality_score numeric,
  avg_engagement_rate numeric,

  notes text,
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz DEFAULT now()
);

-- Content Source Attribution
CREATE TABLE IF NOT EXISTS article_content_sources (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ai_job_id uuid REFERENCES ai_generation_jobs(id) ON DELETE CASCADE,
  insight_id uuid REFERENCES news_insights(id) ON DELETE CASCADE,

  source_type text NOT NULL CHECK (source_type IN ('news_article', 'user_tip', 'api_data', 'live_stats')),
  source_id uuid, -- Reference to news_articles, user tips, etc.
  source_url text,
  source_title text,
  source_publisher text,

  usage_notes text, -- How was this source used in generation

  created_at timestamptz DEFAULT now()
);

-- Daily AI Generation Cost Tracking
CREATE TABLE IF NOT EXISTS ai_generation_costs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  date date NOT NULL,
  ai_provider text NOT NULL,
  ai_model text NOT NULL,

  total_jobs integer DEFAULT 0,
  successful_jobs integer DEFAULT 0,
  failed_jobs integer DEFAULT 0,

  total_tokens integer DEFAULT 0,
  total_cost_usd numeric(10, 4) DEFAULT 0,

  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),

  UNIQUE(date, ai_provider, ai_model)
);

-- Extend news_insights with AI generation fields
ALTER TABLE news_insights
  ADD COLUMN IF NOT EXISTS ai_generated boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS ai_job_id uuid REFERENCES ai_generation_jobs(id),
  ADD COLUMN IF NOT EXISTS ai_model_used text,
  ADD COLUMN IF NOT EXISTS generation_cost_usd numeric(10, 6),
  ADD COLUMN IF NOT EXISTS quality_score numeric CHECK (quality_score >= 0 AND quality_score <= 10),
  ADD COLUMN IF NOT EXISTS content_sources jsonb DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS brand_voice_score numeric CHECK (brand_voice_score >= 0 AND brand_voice_score <= 10);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_ai_jobs_status ON ai_generation_jobs(status);
CREATE INDEX IF NOT EXISTS idx_ai_jobs_sport ON ai_generation_jobs(sport_type);
CREATE INDEX IF NOT EXISTS idx_ai_jobs_created ON ai_generation_jobs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ai_templates_sport ON ai_article_templates(sport_type) WHERE is_active = true;
CREATE INDEX IF NOT EXISTS idx_content_sources_insight ON article_content_sources(insight_id);
CREATE INDEX IF NOT EXISTS idx_ai_costs_date ON ai_generation_costs(date DESC);

-- Enable Row Level Security
ALTER TABLE ai_generation_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_article_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_prompt_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE article_content_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_generation_costs ENABLE ROW LEVEL SECURITY;

-- RLS Policies

-- ai_generation_jobs: Admin full access, users can view published results
CREATE POLICY "Admins can manage AI generation jobs"
  ON ai_generation_jobs FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM admin_users
      WHERE admin_users.user_id = auth.uid()
    )
  );

CREATE POLICY "Users can view completed jobs for published content"
  ON ai_generation_jobs FOR SELECT
  TO authenticated
  USING (status = 'completed' AND published_insight_id IS NOT NULL);

-- ai_article_templates: Admin manage, public read active templates
CREATE POLICY "Admins can manage article templates"
  ON ai_article_templates FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM admin_users
      WHERE admin_users.user_id = auth.uid()
    )
  );

CREATE POLICY "Public can view active templates"
  ON ai_article_templates FOR SELECT
  TO authenticated
  USING (is_active = true);

-- ai_prompt_versions: Admin only
CREATE POLICY "Admins can manage prompt versions"
  ON ai_prompt_versions FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM admin_users
      WHERE admin_users.user_id = auth.uid()
    )
  );

-- article_content_sources: Admin manage, public read
CREATE POLICY "Admins can manage content sources"
  ON article_content_sources FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM admin_users
      WHERE admin_users.user_id = auth.uid()
    )
  );

CREATE POLICY "Public can view content sources"
  ON article_content_sources FOR SELECT
  TO authenticated
  USING (true);

-- ai_generation_costs: Admin only
CREATE POLICY "Admins can view generation costs"
  ON ai_generation_costs FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM admin_users
      WHERE admin_users.user_id = auth.uid()
    )
  );

-- Function to update generation costs
CREATE OR REPLACE FUNCTION update_ai_generation_costs()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.status = 'completed' AND NEW.cost_usd IS NOT NULL THEN
    INSERT INTO ai_generation_costs (date, ai_provider, ai_model, total_jobs, successful_jobs, total_tokens, total_cost_usd)
    VALUES (
      CURRENT_DATE,
      NEW.ai_provider,
      NEW.ai_model,
      1,
      1,
      COALESCE(NEW.tokens_used, 0),
      NEW.cost_usd
    )
    ON CONFLICT (date, ai_provider, ai_model)
    DO UPDATE SET
      total_jobs = ai_generation_costs.total_jobs + 1,
      successful_jobs = ai_generation_costs.successful_jobs + 1,
      total_tokens = ai_generation_costs.total_tokens + COALESCE(NEW.tokens_used, 0),
      total_cost_usd = ai_generation_costs.total_cost_usd + NEW.cost_usd,
      updated_at = now();
  ELSIF NEW.status = 'failed' THEN
    INSERT INTO ai_generation_costs (date, ai_provider, ai_model, total_jobs, failed_jobs)
    VALUES (
      CURRENT_DATE,
      NEW.ai_provider,
      NEW.ai_model,
      1,
      1
    )
    ON CONFLICT (date, ai_provider, ai_model)
    DO UPDATE SET
      total_jobs = ai_generation_costs.total_jobs + 1,
      failed_jobs = ai_generation_costs.failed_jobs + 1,
      updated_at = now();
  END IF;

  RETURN NEW;
END;
$$;

-- Trigger to track costs
DROP TRIGGER IF EXISTS trigger_update_ai_costs ON ai_generation_jobs;
CREATE TRIGGER trigger_update_ai_costs
  AFTER UPDATE ON ai_generation_jobs
  FOR EACH ROW
  WHEN (OLD.status IS DISTINCT FROM NEW.status)
  EXECUTE FUNCTION update_ai_generation_costs();

-- Function to get budget status
CREATE OR REPLACE FUNCTION get_ai_budget_status(
  p_period text DEFAULT 'daily' -- 'daily' or 'monthly'
)
RETURNS TABLE (
  ai_provider text,
  ai_model text,
  total_cost numeric,
  job_count bigint,
  avg_cost_per_job numeric
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF p_period = 'daily' THEN
    RETURN QUERY
    SELECT
      c.ai_provider,
      c.ai_model,
      SUM(c.total_cost_usd)::numeric as total_cost,
      SUM(c.total_jobs)::bigint as job_count,
      CASE
        WHEN SUM(c.total_jobs) > 0 THEN (SUM(c.total_cost_usd) / SUM(c.total_jobs))::numeric
        ELSE 0::numeric
      END as avg_cost_per_job
    FROM ai_generation_costs c
    WHERE c.date = CURRENT_DATE
    GROUP BY c.ai_provider, c.ai_model;
  ELSE
    RETURN QUERY
    SELECT
      c.ai_provider,
      c.ai_model,
      SUM(c.total_cost_usd)::numeric as total_cost,
      SUM(c.total_jobs)::bigint as job_count,
      CASE
        WHEN SUM(c.total_jobs) > 0 THEN (SUM(c.total_cost_usd) / SUM(c.total_jobs))::numeric
        ELSE 0::numeric
      END as avg_cost_per_job
    FROM ai_generation_costs c
    WHERE c.date >= date_trunc('month', CURRENT_DATE)
    GROUP BY c.ai_provider, c.ai_model;
  END IF;
END;
$$;
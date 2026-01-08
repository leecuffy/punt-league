/*
  # Create LeaguePunt News Hub System

  1. New Tables
    - news_categories - Content categories
    - news_articles - Fetched news
    - news_insights - Original analysis
    - quick_bites - Short updates
    - sponsored_posts - Brand content
    - news_reactions - User engagement
    - news_bookmarks - Saved items
    - news_impressions - View tracking
    - affiliate_clicks - Affiliate tracking

  2. Security
    - RLS enabled on all tables
    - Public read for content
    - Authenticated for interactions

  3. Indexes
    - Performance optimized for feed queries
*/

-- Categories
CREATE TABLE news_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text UNIQUE NOT NULL,
  icon text NOT NULL DEFAULT 'newspaper',
  sort_order integer NOT NULL DEFAULT 0,
  is_active boolean DEFAULT true NOT NULL,
  created_at timestamptz DEFAULT now() NOT NULL
);

-- Articles
CREATE TABLE news_articles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text,
  content text,
  image_url text,
  source_name text NOT NULL,
  source_url text NOT NULL,
  category_id uuid REFERENCES news_categories(id) ON DELETE SET NULL,
  published_at timestamptz NOT NULL,
  is_hero boolean DEFAULT false NOT NULL,
  is_trending boolean DEFAULT false NOT NULL,
  view_count integer DEFAULT 0 NOT NULL,
  reaction_count integer DEFAULT 0 NOT NULL,
  comment_count integer DEFAULT 0 NOT NULL,
  created_at timestamptz DEFAULT now() NOT NULL,
  updated_at timestamptz DEFAULT now() NOT NULL
);

-- Insights
CREATE TABLE news_insights (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  content text NOT NULL,
  image_url text,
  author_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  category_id uuid REFERENCES news_categories(id) ON DELETE SET NULL,
  is_featured boolean DEFAULT false NOT NULL,
  view_count integer DEFAULT 0 NOT NULL,
  reaction_count integer DEFAULT 0 NOT NULL,
  published_at timestamptz DEFAULT now() NOT NULL,
  created_at timestamptz DEFAULT now() NOT NULL,
  updated_at timestamptz DEFAULT now() NOT NULL
);

-- Quick Bites
CREATE TABLE quick_bites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  content text NOT NULL,
  category_id uuid REFERENCES news_categories(id) ON DELETE SET NULL,
  link_url text,
  view_count integer DEFAULT 0 NOT NULL,
  reaction_count integer DEFAULT 0 NOT NULL,
  created_at timestamptz DEFAULT now() NOT NULL
);

-- Sponsored Posts
CREATE TABLE sponsored_posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text NOT NULL,
  image_url text NOT NULL,
  link_url text NOT NULL,
  sponsor_name text NOT NULL,
  campaign_id text,
  category_id uuid REFERENCES news_categories(id) ON DELETE SET NULL,
  start_date timestamptz NOT NULL,
  end_date timestamptz NOT NULL,
  is_active boolean DEFAULT true NOT NULL,
  target_impressions integer DEFAULT 0 NOT NULL,
  impression_count integer DEFAULT 0 NOT NULL,
  click_count integer DEFAULT 0 NOT NULL,
  created_at timestamptz DEFAULT now() NOT NULL,
  updated_at timestamptz DEFAULT now() NOT NULL
);

-- Reactions
CREATE TABLE news_reactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  content_type text NOT NULL,
  content_id uuid NOT NULL,
  reaction_type text NOT NULL,
  created_at timestamptz DEFAULT now() NOT NULL,
  UNIQUE(user_id, content_type, content_id)
);

-- Bookmarks
CREATE TABLE news_bookmarks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  content_type text NOT NULL,
  content_id uuid NOT NULL,
  created_at timestamptz DEFAULT now() NOT NULL,
  UNIQUE(user_id, content_type, content_id)
);

-- Impressions
CREATE TABLE news_impressions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  content_type text NOT NULL,
  content_id uuid,
  session_id text NOT NULL,
  created_at timestamptz DEFAULT now() NOT NULL
);

-- Affiliate Clicks
CREATE TABLE affiliate_clicks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  content_type text NOT NULL,
  content_id uuid,
  affiliate_type text NOT NULL,
  destination_url text NOT NULL,
  session_id text NOT NULL,
  created_at timestamptz DEFAULT now() NOT NULL
);

-- Indexes
CREATE INDEX idx_news_articles_category ON news_articles(category_id);
CREATE INDEX idx_news_articles_published ON news_articles(published_at DESC);
CREATE INDEX idx_news_articles_hero ON news_articles(is_hero) WHERE is_hero = true;
CREATE INDEX idx_news_insights_published ON news_insights(published_at DESC);
CREATE INDEX idx_quick_bites_created ON quick_bites(created_at DESC);
CREATE INDEX idx_sponsored_active ON sponsored_posts(is_active) WHERE is_active = true;
CREATE INDEX idx_reactions_content ON news_reactions(content_type, content_id);
CREATE INDEX idx_bookmarks_user ON news_bookmarks(user_id);
CREATE INDEX idx_impressions_content ON news_impressions(content_type, content_id);

-- Enable RLS
ALTER TABLE news_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE news_articles ENABLE ROW LEVEL SECURITY;
ALTER TABLE news_insights ENABLE ROW LEVEL SECURITY;
ALTER TABLE quick_bites ENABLE ROW LEVEL SECURITY;
ALTER TABLE sponsored_posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE news_reactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE news_bookmarks ENABLE ROW LEVEL SECURITY;
ALTER TABLE news_impressions ENABLE ROW LEVEL SECURITY;
ALTER TABLE affiliate_clicks ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "view_categories" ON news_categories FOR SELECT USING (is_active = true);
CREATE POLICY "view_articles" ON news_articles FOR SELECT USING (true);
CREATE POLICY "view_insights" ON news_insights FOR SELECT USING (true);
CREATE POLICY "view_quick_bites" ON quick_bites FOR SELECT USING (true);
CREATE POLICY "view_sponsored" ON sponsored_posts FOR SELECT USING (is_active = true);
CREATE POLICY "view_reactions" ON news_reactions FOR SELECT USING (true);
CREATE POLICY "add_reaction" ON news_reactions FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "delete_reaction" ON news_reactions FOR DELETE TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "view_bookmarks" ON news_bookmarks FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "add_bookmark" ON news_bookmarks FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "delete_bookmark" ON news_bookmarks FOR DELETE TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "add_impression" ON news_impressions FOR INSERT WITH CHECK (true);
CREATE POLICY "add_click" ON affiliate_clicks FOR INSERT WITH CHECK (true);

-- Insert default categories
INSERT INTO news_categories (name, slug, icon, sort_order) VALUES
  ('Football', 'football', 'football', 1),
  ('Boxing', 'boxing', 'box', 2),
  ('F1', 'f1', 'car', 3),
  ('Trending', 'trending', 'trending-up', 4),
  ('Community', 'community', 'users', 5);

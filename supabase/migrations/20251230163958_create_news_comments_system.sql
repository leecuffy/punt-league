/*
  # Create News Comments System

  1. New Tables
    - `news_comments` - User comments on news articles, insights, and quick bites
      - `id` (uuid, primary key)
      - `user_id` (uuid, references auth.users)
      - `content_type` (text) - 'article', 'insight', or 'quick_bite'
      - `content_id` (uuid) - references the content being commented on
      - `comment_text` (text) - the comment content
      - `parent_comment_id` (uuid) - for nested replies
      - `is_edited` (boolean) - tracks if comment was edited
      - `created_at` (timestamptz)
      - `updated_at` (timestamptz)

  2. Security
    - Enable RLS on news_comments table
    - Anyone can view comments
    - Authenticated users can create comments
    - Users can only edit/delete their own comments

  3. Triggers
    - Auto-update comment_count on news_articles when comments are added/removed
    - Auto-update updated_at timestamp on comment edits

  4. Indexes
    - Performance optimized for content lookups
    - User comment history queries
*/

-- Create news_comments table
CREATE TABLE IF NOT EXISTS news_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  content_type text NOT NULL CHECK (content_type IN ('article', 'insight', 'quick_bite')),
  content_id uuid NOT NULL,
  comment_text text NOT NULL CHECK (length(comment_text) > 0 AND length(comment_text) <= 1000),
  parent_comment_id uuid REFERENCES news_comments(id) ON DELETE CASCADE,
  is_edited boolean DEFAULT false NOT NULL,
  created_at timestamptz DEFAULT now() NOT NULL,
  updated_at timestamptz DEFAULT now() NOT NULL
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_news_comments_content ON news_comments(content_type, content_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_news_comments_user ON news_comments(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_news_comments_parent ON news_comments(parent_comment_id) WHERE parent_comment_id IS NOT NULL;

-- Enable RLS
ALTER TABLE news_comments ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "view_comments" ON news_comments FOR SELECT USING (true);

CREATE POLICY "add_comment" ON news_comments FOR INSERT TO authenticated
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "update_own_comment" ON news_comments FOR UPDATE TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "delete_own_comment" ON news_comments FOR DELETE TO authenticated
USING (auth.uid() = user_id);

-- Function to update comment_count on news_articles
CREATE OR REPLACE FUNCTION update_article_comment_count()
RETURNS TRIGGER
SECURITY DEFINER
SET search_path = public, pg_temp
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.content_type = 'article' THEN
      UPDATE news_articles
      SET comment_count = comment_count + 1
      WHERE id = NEW.content_id;
    END IF;
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    IF OLD.content_type = 'article' THEN
      UPDATE news_articles
      SET comment_count = GREATEST(0, comment_count - 1)
      WHERE id = OLD.content_id;
    END IF;
    RETURN OLD;
  END IF;
  RETURN NULL;
END;
$$;

-- Trigger to auto-update comment_count
DROP TRIGGER IF EXISTS trigger_update_article_comment_count ON news_comments;
CREATE TRIGGER trigger_update_article_comment_count
  AFTER INSERT OR DELETE ON news_comments
  FOR EACH ROW
  EXECUTE FUNCTION update_article_comment_count();

-- Function to auto-update updated_at timestamp
CREATE OR REPLACE FUNCTION update_comment_timestamp()
RETURNS TRIGGER
SECURITY DEFINER
SET search_path = public, pg_temp
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  NEW.is_edited = true;
  RETURN NEW;
END;
$$;

-- Trigger to auto-update timestamp on edit
DROP TRIGGER IF EXISTS trigger_update_comment_timestamp ON news_comments;
CREATE TRIGGER trigger_update_comment_timestamp
  BEFORE UPDATE ON news_comments
  FOR EACH ROW
  WHEN (OLD.comment_text IS DISTINCT FROM NEW.comment_text)
  EXECUTE FUNCTION update_comment_timestamp();
